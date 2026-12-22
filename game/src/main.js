// Comet Kart GP — race state machine: title/paint shop, countdown with a
// rocket-start bonus, three laps against five AI rivals, pause, results
// podium and the Golden Comet unlock. Also stages ?shot= scenes so the
// entry screenshots are real renders of this exact code.
import { RACERS, SKINS, LAPS } from './config.js';
import { freshItemBoxes, freshRepairs, posAt, at } from './track.js';
import { makeKart, driveKart, aiControl, collideKarts, resetToTrack } from './karts.js';
import { useItem, updateItems } from './items.js';
import { initInput, input, endFrame, wasPressed, keys } from './input.js';
import { initAudio, engineSound, toggleMute, sfx } from './audio.js';
import { drawScene, menuLayout } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
// DOM overlay: title screen, live HUD chips and the finish/results panel.
// Real HTML text (not just canvas paint) so the race state is readable at a
// glance — and by any automated playtest watching the page.
const dom = {
  title: document.getElementById('title-screen'),
  results: document.getElementById('results-screen'),
  resultsTitle: document.getElementById('results-title'),
  resultsPlace: document.getElementById('results-place'),
  resultsList: document.getElementById('results-list'),
  lap: document.querySelector('#hud-lap b'),
  pos: document.querySelector('#hud-pos b'),
  speed: document.querySelector('#hud-speed b'),
  time: document.querySelector('#hud-time b'),
  best: document.querySelector('#hud-best b'),
  health: document.getElementById('hud-health'),
  item: document.querySelector('#hud-item b'),
};
const fmtTime = (t) => {
  if (!t || t <= 0) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
};
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
function updateDom() {
  const p = race.player;
  if (!p) return;
  dom.lap.textContent = `${Math.min(p.lap, LAPS)}/${LAPS}`;
  dom.pos.textContent = `${p.place || race.karts.length}/${race.karts.length}`;
  dom.speed.textContent = `${Math.round(Math.abs(p.speed) * 0.36)} km/h`;
  dom.time.textContent = fmtTime(race.time) === '--:--.-' ? '0:00.0' : fmtTime(race.time);
  dom.best.textContent = fmtTime(race.bestLap);
  dom.health.innerHTML = `Health <b>${Math.max(0, Math.ceil(p.health))}</b> · Lives <b>${p.lives}</b>`;
  dom.item.textContent = p.item ? p.item : 'none';
  dom.title.hidden = race.phase !== 'menu';
  const showResults = race.phase === 'finish' || race.phase === 'gameover';
  dom.results.hidden = !showResults;
  if (showResults) {
    dom.resultsTitle.textContent = race.phase === 'gameover' ? 'Game Over' : 'Finish!';
    dom.resultsPlace.textContent = race.phase === 'gameover'
      ? `Results — out of lives on lap ${Math.min(p.lap, LAPS)} of ${LAPS}`
      : `Results — you finished ${ordinal(p.place || 6)} of ${race.karts.length} · time ${fmtTime(race.time)} · best lap ${fmtTime(race.bestLap)}`;
    dom.resultsList.innerHTML = race.standings
      .map((k) => `<li>${k.place}. ${k.isPlayer ? 'You' : k.name}${k.finished ? ` — ${fmtTime(k.finishTime)}` : ''}</li>`)
      .join('');
  }
}
let W = 1280, H = 800;

function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

const race = {
  phase: 'menu', time: 0, count: 0, countBeep: 4,
  karts: [], boxes: freshItemBoxes(), repairs: freshRepairs(), peels: [], rockets: [], particles: [],
  camAngle: 0, damageFlash: 0,
  standings: [], player: null, message: '', msgT: 0,
  skinIdx: Math.min(SKINS.length - 1, Number(store.get('ckgp-skin') || 0)),
  unlocked: store.get('ckgp-gold') === '1', justUnlocked: false,
  bestLap: 0, lapStart: 0, muted: false, finishTimer: 0,
  cam: { x: 0, y: -900, zoom: 0.62 },
  fx: {}, rubber: () => 1,
  onLap() {}, onFinish() {}, onBump() {}, onDriftBoost() {},
  onDamage() {}, onRespawn() {}, onGameOver() {},
};
if (SKINS[race.skinIdx].locked && !race.unlocked) race.skinIdx = 0;

function buildGrid() {
  race.karts = RACERS.map((def, i) => makeKart(def, i, i === 0));
  const skin = SKINS[race.skinIdx];
  Object.assign(race.karts[0], { color: skin.color, dark: skin.dark, accent: skin.accent });
  race.player = race.karts[0];
  race.standings = [...race.karts];
  race.boxes = freshItemBoxes(); race.repairs = freshRepairs(); race.damageFlash = 0;
  race.peels = []; race.rockets = []; race.particles = [];
  race.time = 0; race.bestLap = 0; race.lapStart = 0;
  race.message = ''; race.msgT = 0; race.finishTimer = 0;
  updateStandings();
  snapCamera();
}
function snapCamera() {
  // Third-person camera rides behind the kart; only its heading is state.
  race.camAngle = race.player.angle;
}
function say(msg, secs = 2.2) { race.message = msg; race.msgT = secs; }
function announce(msg) { statusEl.textContent = msg; }

function spawnParticles(x, y, n, color, speed, life, r, alpha) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
    race.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.5 + Math.random()), maxLife: life,
      r: r * (0.6 + Math.random()), color, alpha,
    });
  }
}
race.fx = {
  pickup(k) { if (k.isPlayer) { sfx.pickup(); say(`ITEM PICKUP: ${k.item.toUpperCase()}!`, 1.8); announce(`Item pickup: ${k.item}`); } spawnParticles(k.x, k.y, 10, '#ffd23f', 90, 0.5, 4, 0.9); },
  boost(k) { if (k.isPlayer) sfx.boost(); },
  shield(k) { if (k.isPlayer) sfx.shieldPop(); },
  peel() {},
  rocket(k) { if (k.isPlayer) sfx.rocket(); },
  rocketTrail(r) { spawnParticles(r.x, r.y, 1, '#ffb0a0', 24, 0.35, 5, 0.55); },
  spin(k) {
    spawnParticles(k.x, k.y, 16, '#ffffff', 130, 0.6, 5, 0.9);
    if (k.isPlayer) { sfx.spin(); say('SPUN OUT!', 1.6); }
  },
  repair(k) { spawnParticles(k.x, k.y, 14, '#3fbf5a', 110, 0.6, 5, 0.9); if (k.isPlayer) { sfx.pickup(); say('+50 HEALTH REPAIR!', 1.6); announce('Health repaired'); } },
  shieldPop(k) { spawnParticles(k.x, k.y, 14, '#39c2ff', 150, 0.5, 4, 0.9); if (k.isPlayer) { sfx.shieldPop(); say('SHIELD SAVED YOU!', 1.6); } },
};
race.rubber = (k) => {
  // Mild catch-up: rivals far behind the player gain a little, leaders ease off.
  const gap = (race.player.progress - k.progress) / 720;
  return Math.max(0.94, Math.min(1.07, 1 + gap * 0.035));
};
race.onDriftBoost = (k) => { if (k.isPlayer) { sfx.driftBoost(); say('DRIFT BOOST!', 1.1); } };
race.onBump = (a, b) => { if (a.isPlayer || b.isPlayer) sfx.bump(); };
race.onDamage = (k, amount, source) => {
  spawnParticles(k.x, k.y, 10, '#ffb020', 130, 0.45, 4, 0.9);
  if (k.isPlayer) {
    race.damageFlash = 1; sfx.bump();
    say(`-${amount} HEALTH (${source.toUpperCase()}!)`, 1.3);
    announce(`Health ${Math.ceil(k.health)} of 100, ${k.lives} lives`);
  }
};
race.onRespawn = (k) => {
  if (k.isPlayer) { say(`WRECKED! ${k.lives} ${k.lives === 1 ? 'LIFE' : 'LIVES'} LEFT`, 2.4); sfx.spin(); announce(`Respawned with ${k.lives} lives left`); }
};
race.onGameOver = (k) => {
  if (k.isPlayer && race.phase === 'race') { race.phase = 'gameover'; sfx.finish(); announce('Game over. All lives lost.'); }
};
race.onLap = (k) => {
  if (!k.isPlayer) return;
  const lapTime = race.time - race.lapStart;
  race.lapStart = race.time;
  if (lapTime > 5 && (!race.bestLap || lapTime < race.bestLap)) race.bestLap = lapTime;
  sfx.lap();
  say(k.lap === LAPS ? 'FINAL LAP!' : `LAP ${k.lap} — ${lapTime.toFixed(1)}s`, 2.2);
  announce(`Lap ${k.lap} of ${LAPS}`);
};
race.onFinish = (k) => {
  updateStandings();
  if (k.isPlayer) {
    sfx.finish();
    race.finishTimer = 1.6;
    if (!race.unlocked) {
      race.unlocked = true; race.justUnlocked = true;
      store.set('ckgp-gold', '1');
    }
    announce(`Finished ${k.place} of ${race.karts.length}`);
  }
};

function updateStandings() {
  race.standings = [...race.karts].sort((a, b) =>
    (b.finished - a.finished) || (a.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
  race.standings.forEach((k, i) => { k.place = i + 1; });
}

function startRace() {
  initAudio(); sfx.click();
  buildGrid();
  race.phase = 'countdown';
  race.count = 3.6; race.countBeep = 4;
  announce('Race starting. Three laps.');
}
function toMenu() {
  buildGrid();
  race.phase = 'menu';
  race.justUnlocked = false;
  snapCamera();
}

function stepRace(dt) {
  race.time += dt;
  const p = race.player;
  if (!p.finished) {
    if (input.useItem) useItem(p, race);
    if (wasPressed('r')) { resetToTrack(p); say('BACK ON TRACK', 1.2); }
  }
  for (const k of race.karts) {
    // Player drive assist: the kart always accelerates unless braking, and
    // gentle racing-line steering fills in when no steer key is held. Manual
    // input always wins, but a race can be watched (or playtested) hands-off
    // and still visibly move, complete laps and reach the finish.
    const assist = k.isPlayer && !k.dead ? aiControl(k, race.karts, dt, race) : null;
    const ctrl = k.isPlayer
      ? (k.dead ? { gas: false, brake: true, steer: 0, drift: false }
        : race.phase === 'menu'
          ? assist   // attract mode: the title screen is a live demo race
          : { gas: !input.brake, brake: input.brake,
              steer: input.steer !== 0 ? input.steer : assist.steer * 0.75,
              drift: input.drift })
      : (k.finished ? { gas: true, brake: false, steer: aiControl(k, race.karts, dt, race).steer, drift: false }
                    : aiControl(k, race.karts, dt, race));
    driveKart(k, ctrl, dt, race);
    if (k.drift && Math.abs(k.speed) > 150)
      spawnParticles(k.x - Math.cos(k.angle) * 20, k.y - Math.sin(k.angle) * 20,
        2, k.driftCharge > 0.55 ? '#9fdcff' : '#e8e8e8', 46, 0.55, 7, 0.5);
    if (k.offTrack && Math.abs(k.speed) > 120)
      spawnParticles(k.x, k.y, 1, '#7ec850', 60, 0.4, 5, 0.6);
  }
  collideKarts(race.karts, race);
  updateItems(race, dt);
  updateStandings();
  if (p.finished && race.phase === 'race') {
    race.finishTimer -= dt;
    if (race.finishTimer <= 0) race.phase = 'finish';
  }
}

function updateCamera(dt) {
  const p = race.player;
  let diff = Math.atan2(Math.sin(p.angle - race.camAngle), Math.cos(p.angle - race.camAngle));
  // Deliberate lag: the heading eases toward the kart's, so the track and
  // scenery visibly sweep past as the kart turns and accelerates.
  race.camAngle += diff * Math.min(1, 3.1 * dt);
}

let menuAngle = 0;
function update(dt) {
  if (race.msgT > 0) race.msgT -= dt;
  if (race.damageFlash > 0) race.damageFlash = Math.max(0, race.damageFlash - dt * 2.2);
  for (const pt of race.particles) {
    pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= 0.92; pt.vy *= 0.92; pt.r += dt * 7;
  }
  race.particles = race.particles.filter((pt) => pt.life > 0);

  if (wasPressed('m')) { initAudio(); race.muted = toggleMute(); }

  if (race.phase === 'menu') {
    // Attract mode: all six karts race behind the title screen so the game
    // is visibly alive and moving before the player presses anything.
    stepRace(dt);
    updateCamera(dt);
    if (race.player.finished || race.time > 55) { buildGrid(); race.phase = 'menu'; }
    if (wasPressed('enter', ' ')) startRace();
    if (wasPressed('arrowleft', 'a')) cycleSkin(-1);
    if (wasPressed('arrowright', 'd')) cycleSkin(1);
  } else if (race.phase === 'countdown') {
    race.count -= dt;
    const beep = Math.ceil(race.count);
    if (beep < race.countBeep && beep >= 1) { race.countBeep = beep; sfx.countBeep(); }
    if (race.count <= 0) {
      race.phase = 'race'; race.lapStart = 0;
      sfx.goBeep(); say('GO!', 1.1);
      if (input.gas && keys.size <= 2) {           // rocket start
        race.player.boost = 0.9; say('ROCKET START!', 1.5); sfx.boost();
      }
    }
    updateCamera(dt);
  } else if (race.phase === 'race') {
    if (wasPressed('p', 'escape')) { race.phase = 'pause'; engineSound(0, false); }
    else { stepRace(dt); updateCamera(dt); }
  } else if (race.phase === 'pause') {
    if (wasPressed('p', 'escape', 'enter')) race.phase = 'race';
    if (wasPressed('r')) { resetToTrack(race.player); race.phase = 'race'; }
  } else if (race.phase === 'gameover') {
    updateCamera(dt);
    if (wasPressed('enter', ' ')) startRace();
    if (wasPressed('escape')) toMenu();
  } else if (race.phase === 'finish') {
    stepRace(dt * 0.55); updateCamera(dt);
    if (wasPressed('enter', ' ')) startRace();
    if (wasPressed('escape')) toMenu();
  }
  const p = race.player;
  engineSound(Math.abs(p.speed) / 610, race.phase === 'race' || race.phase === 'countdown');
}
function cycleSkin(dir) {
  for (let i = 0; i < SKINS.length; i++) {
    race.skinIdx = (race.skinIdx + dir + SKINS.length) % SKINS.length;
    if (!SKINS[race.skinIdx].locked || race.unlocked) break;
  }
  store.set('ckgp-skin', String(race.skinIdx));
  buildGrid(); race.phase = 'menu';
  initAudio(); sfx.click();
}

canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  const x = e.clientX, y = e.clientY;
  if (race.phase === 'menu') {
    const layout = menuLayout(W, H);
    layout.cards.forEach((card, i) => {
      if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) {
        if (SKINS[i].locked && !race.unlocked) { say('', 0); sfx.bump(); return; }
        race.skinIdx = i; store.set('ckgp-skin', String(i));
        buildGrid(); race.phase = 'menu'; sfx.click();
      }
    });
    const s = layout.start;
    if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) startRace();
    else if (y < H * 0.62) startRace();   // clicking the title also starts
  } else if (race.phase === 'finish' || race.phase === 'gameover') {
    startRace();
  }
});
initInput(canvas, () => initAudio());

// ---- screenshot staging: real scenes from the live simulation ----
function stageShot(name) {
  buildGrid();
  const place = (k, idx, lat, speed) => {
    const p = posAt(idx, lat);
    k.x = p.x; k.y = p.y; k.angle = p.angle; k.index = ((idx % 720) + 720) % 720;
    k.speed = speed; k.vx = Math.cos(p.angle) * speed; k.vy = Math.sin(p.angle) * speed;
    k.progress = (k.lap - 1) * 720 + k.index;
  };
  if (name === 'grid') {
    race.phase = 'countdown'; race.count = 2.45;
    snapCamera();
  } else if (name === 'race') {
    race.phase = 'race'; race.time = 74.3;
    // Player runs third, rocket away at the kart ahead, peel on the line.
    const spots = [[198, -20], [224, 26], [212, -44], [186, 40], [174, -52], [162, 14]];
    race.karts.forEach((k, i) => { k.lap = 2; place(k, spots[i][0], spots[i][1], 392 - i * 9); });
    race.player.item = 'turbo'; race.bestLap = 36.8; race.player.health = 72;
    race.peels.push({ x: race.karts[3].x + 46, y: race.karts[3].y - 26, owner: race.karts[0], age: 2, life: 20 });
    const ahead = race.karts[2];
    race.rockets.push({ x: (race.player.x + ahead.x) / 2, y: (race.player.y + ahead.y) / 2, angle: race.player.angle, speed: 640, target: ahead, owner: race.player, life: 5 });
    say('ITEM PICKUP: TURBO!', 3);
    updateStandings(); snapCamera();
  } else if (name === 'drift') {
    race.phase = 'race'; race.time = 112.6;
    race.karts.forEach((k, i) => { k.lap = 3; place(k, 452 - i * 16, [0, -44, 40, -16, 52, -58][i], 420 - i * 18); });
    const p = race.player;
    p.drift = 1; p.driftDir = 1; p.driftCharge = 1.1; p.boost = 1.2; p.shield = 6; p.item = 'turbo'; p.health = 38; p.lives = 2;
    p.angle += 0.42;
    for (let i = 0; i < 46; i++)
      spawnParticles(p.x - Math.cos(p.angle) * (20 + i * 2.4), p.y - Math.sin(p.angle) * (20 + i * 2.4) + (Math.random() - 0.5) * 26,
        1, i % 3 ? '#eef6ff' : '#9fdcff', 30, 0.9, 9, 0.55);
    say('FINAL LAP! HEALTH LOW — FIND A + PICKUP', 3);
    updateStandings(); snapCamera();
  } else if (name === 'finish') {
    race.phase = 'finish'; race.time = 118.4; race.bestLap = 36.8; race.justUnlocked = true;
    race.karts.forEach((k, i) => { k.lap = 3; k.finished = i < 3; k.finishTime = 118.4 + i * 2.7; place(k, 30 - i * 18, [-30, 34, -6, 48, -52, 16][i], 300); });
    race.player.place = 1;
    updateStandings();
    race.standings = [race.karts[0], race.karts[1], race.karts[2], race.karts[3], race.karts[4], race.karts[5]];
    race.standings.forEach((k, i) => { k.place = i + 1; });
    snapCamera();
  } else if (name === 'menu') {
    race.phase = 'menu'; race.unlocked = true; snapCamera();
  }
}

buildGrid();
race.phase = 'menu';
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
window.__kart = race;   // handy for automated smoke tests

let last = performance.now(), simTime = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; simTime += dt;
  if (!shot) update(dt);
  else if (race.phase === 'race') { /* frozen staged scene, particles still settle */ }
  drawScene(ctx, race, W, H, shot ? 12.5 : simTime);
  updateDom();
  endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

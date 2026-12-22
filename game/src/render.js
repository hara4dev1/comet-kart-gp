// HUD and screens: lap, place, time, speed, item-pickup slot, health
// bar and lives, standings, minimap, title / paint-shop menu (title
// shown immediately), countdown, pause, game over and results podium.
// The 3D third-person world itself is drawn by render3d.js.
import { TRACK_HALF, LAPS, ITEMS, SKINS, CONTROLS } from './config.js';
import { points, WORLD } from './track.js';
import { drawWorld3d } from './render3d.js';

const FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';
export const fmtTime = (t) => {
  if (!isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill = 'rgba(10,24,18,0.72)') {
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = '') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

// ---------- karts & items ----------
export function drawKart(ctx, k, time, scale = 1) {
  ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.angle); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(3, 7, 27, 17, 0, 0, 7); ctx.fill();
  if (k.boost > 0) {  // boost flames
    const f = 26 + Math.sin(time * 42 + k.slot) * 9;
    const grad = ctx.createLinearGradient(-24, 0, -24 - f, 0);
    grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.4, '#ff8a1e'); grad.addColorStop(1, 'rgba(255,60,30,0)');
    ctx.fillStyle = grad;
    for (const dy of [-9, 9]) {
      ctx.beginPath(); ctx.moveTo(-22, dy - 6); ctx.lineTo(-24 - f, dy); ctx.lineTo(-22, dy + 6);
      ctx.closePath(); ctx.fill();
    }
  }
  // wheels
  ctx.fillStyle = '#14161a';
  for (const [wx, wy] of [[15, -17], [15, 17], [-16, -18], [-16, 18]]) {
    rr(ctx, wx - 8, wy - 6, 16, 12, 4); ctx.fill();
    ctx.fillStyle = '#c8ccd2'; ctx.beginPath(); ctx.arc(wx, wy, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#14161a';
  }
  // body
  ctx.fillStyle = k.dark; rr(ctx, -25, -17, 52, 34, 12); ctx.fill();
  ctx.fillStyle = k.color; rr(ctx, -23, -15, 48, 30, 11); ctx.fill();
  ctx.fillStyle = k.accent;  // nose stripe
  ctx.beginPath(); ctx.moveTo(8, -6); ctx.lineTo(26, -3); ctx.lineTo(26, 3); ctx.lineTo(8, 6);
  ctx.closePath(); ctx.fill();
  // side pods + spoiler
  ctx.fillStyle = k.dark;
  rr(ctx, -8, -20, 22, 7, 3); ctx.fill(); rr(ctx, -8, 13, 22, 7, 3); ctx.fill();
  rr(ctx, -30, -20, 8, 40, 3); ctx.fill();
  ctx.fillStyle = k.accent; rr(ctx, -30, -20, 8, 9, 3); ctx.fill(); rr(ctx, -30, 11, 8, 9, 3); ctx.fill();
  // seat + driver
  ctx.fillStyle = '#22262e'; rr(ctx, -16, -11, 22, 22, 7); ctx.fill();
  ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(-4, 0, 10.5, 0, 7); ctx.fill();      // suit
  ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(1, 0, 8.6, 0, 7); ctx.fill();       // helmet shell base
  ctx.fillStyle = k.accent; ctx.beginPath(); ctx.arc(1, 0, 8.6, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
  ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(1, 0, 8.6, -Math.PI * 0.45, Math.PI * 0.45); ctx.fill();
  ctx.fillStyle = '#17202a'; rr(ctx, 5, -6.5, 6, 13, 3); ctx.fill();                      // visor
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; rr(ctx, 8.4, -5, 2, 6, 1); ctx.fill();
  // steering wheel
  ctx.strokeStyle = '#14161a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(11, 0, 5.5, 0, 7); ctx.stroke();
  if (k.shield > 0) {
    ctx.strokeStyle = `rgba(90,210,255,${0.65 + Math.sin(time * 7) * 0.25})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(90,210,255,0.13)';
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, 7); ctx.fill();
  }
  ctx.restore();
  // name tag
  if (scale === 1) {
    ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(k.name).width + 14;
    panel(ctx, k.x - w / 2, k.y - 52, w, 20, k.isPlayer ? 'rgba(160,30,20,0.85)' : 'rgba(10,20,16,0.66)');
    text(ctx, k.name, k.x, k.y - 41, 13, '#fff', 'center');
  }
}

// ---------- HUD ----------
function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h, 'rgba(10,24,18,0.62)');
  const sx = (v) => x + 12 + (v - WORLD.minX) / (WORLD.maxX - WORLD.minX) * (w - 24);
  const sy = (v) => y + 10 + (v - WORLD.minY) / (WORLD.maxY - WORLD.minY) * (h - 20);
  ctx.beginPath();
  points.forEach((p, i) => i === 0 ? ctx.moveTo(sx(p.x), sy(p.y)) : ctx.lineTo(sx(p.x), sy(p.y)));
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#3c4148'; ctx.lineWidth = 3; ctx.stroke();
  for (const k of race.karts) {
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 6 : 4.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = k.isPlayer ? 2.4 : 1.4; ctx.stroke();
  }
}

function drawHud(ctx, race, w, h) {
  const p = race.player;
  // top-left: lap + time
  panel(ctx, 16, 16, 238, 86);
  text(ctx, `LAP ${Math.min(p.lap, LAPS)}/${LAPS}`, 34, 44, 34, '#ffd23f');
  text(ctx, fmtTime(race.time), 34, 80, 22, '#fff');
  if (race.bestLap) text(ctx, `BEST ${fmtTime(race.bestLap)}`, 150, 80, 15, '#9fe8b0');
  // top-centre: place
  panel(ctx, w / 2 - 86, 16, 172, 86);
  text(ctx, ordinal(p.place), w / 2, 50, 46, p.place === 1 ? '#ffd23f' : '#fff', 'center');
  text(ctx, `of ${race.karts.length}`, w / 2, 84, 16, '#cfe8d4', 'center');
  // top-right: standings
  panel(ctx, w - 196, 16, 180, 34 + race.karts.length * 27);
  text(ctx, 'STANDINGS', w - 106, 36, 16, '#ffd23f', 'center');
  race.standings.forEach((k, i) => {
    const yy = 64 + i * 27;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(255,210,63,0.22)'; rr(ctx, w - 188, yy - 12, 164, 24, 7); ctx.fill(); }
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(w - 168, yy, 8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, `${i + 1}. ${k.name}`, w - 152, yy, 16, '#fff');
    text(ctx, k.finished ? 'FIN' : `L${Math.min(k.lap, LAPS)}`, w - 34, yy, 14, '#cfe8d4', 'right');
  });
  // bottom-right: speed + drift charge
  panel(ctx, w - 216, h - 112, 200, 96);
  const kmh = Math.round(Math.abs(p.speed) * 0.36);
  text(ctx, `${kmh}`, w - 118, h - 76, 52, p.boost > 0 ? '#ff8a1e' : '#fff', 'center');
  text(ctx, 'km/h', w - 118, h - 36, 16, '#cfe8d4', 'center');
  if (p.drift) {
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; rr(ctx, w - 200, h - 128, 168, 12, 6); ctx.fill();
    ctx.fillStyle = p.driftCharge > 0.55 ? '#39c2ff' : '#ffd23f';
    rr(ctx, w - 200, h - 128, 168 * Math.min(1, p.driftCharge / 1.2), 12, 6); ctx.fill();
    text(ctx, 'DRIFT!', w - 116, h - 142, 17, '#39c2ff', 'center');
  }
  // bottom-left: item slot + minimap above it
  drawMinimap(ctx, race, 16, h - 268, 196, 168);
  panel(ctx, 16, h - 88, 196, 72);
  if (p.item) {
    const it = ITEMS[p.item];
    ctx.fillStyle = it.color; rr(ctx, 30, h - 76, 48, 48, 10); ctx.fill();
    text(ctx, it.icon, 54, h - 51, 30, '#17202a', 'center');
    text(ctx, it.label, 92, h - 62, 21, '#fff');
    text(ctx, 'ITEM PICKUP · SPACE', 92, h - 38, 12.5, '#cfe8d4');
  } else {
    text(ctx, 'NO ITEM', 114, h - 62, 20, '#8fae97', 'center');
    text(ctx, 'drive through a ? pickup', 114, h - 38, 12.5, '#8fae97', 'center');
  }
  if (p.shield > 0) text(ctx, '◉ SHIELD UP', 114, h - 286, 17, '#39c2ff', 'center');
  // bottom-centre: health bar + lives (hearts)
  panel(ctx, w / 2 - 190, h - 92, 380, 76);
  text(ctx, 'HEALTH', w / 2 - 168, h - 70, 17, '#fff');
  const hearts = '♥'.repeat(Math.max(0, p.lives)) + '♡'.repeat(Math.max(0, 3 - p.lives));
  text(ctx, hearts, w / 2 + 168, h - 70, 24, '#ff4d6d', 'right');
  text(ctx, `LIVES ${Math.max(0, p.lives)}`, w / 2 + 58, h - 70, 15, '#cfe8d4', 'right');
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; rr(ctx, w / 2 - 168, h - 50, 336, 22, 11); ctx.fill();
  const hp = Math.max(0, p.health) / 100;
  ctx.fillStyle = hp > 0.45 ? '#3fbf5a' : hp > 0.22 ? '#ffd23f' : '#ff4d4d';
  if (hp > 0) { rr(ctx, w / 2 - 168, h - 50, Math.max(22, 336 * hp), 22, 11); ctx.fill(); }
  text(ctx, `${Math.ceil(Math.max(0, p.health))} / 100`, w / 2, h - 39, 16, '#fff', 'center');
  if (race.message && race.msgT > 0) {
    ctx.globalAlpha = Math.min(1, race.msgT);
    text(ctx, race.message, w / 2, h * 0.24, 44, '#ffd23f', 'center');
    ctx.globalAlpha = 1;
  }
  if (race.muted) text(ctx, 'MUTED (M)', w - 106, h - 132, 14, '#cfe8d4', 'center');
}

// ---------- screens ----------
export function menuLayout(w, h) {
  const cardW = Math.min(150, (w - 120) / 4), gap = 14;
  const totalW = cardW * 4 + gap * 3, x0 = w / 2 - totalW / 2, y = h * 0.52;
  return {
    cards: SKINS.map((s, i) => ({ x: x0 + i * (cardW + gap), y, w: cardW, h: 128, skin: s })),
    start: { x: w / 2 - 170, y: y + 158, w: 340, h: 64 },
  };
}

function drawMenu(ctx, race, w, h, time) {
  ctx.fillStyle = 'rgba(8,26,16,0.55)'; ctx.fillRect(0, 0, w, h);
  text(ctx, '★ COMET KART GP ★', w / 2, h * 0.13, Math.min(72, w / 13), '#ffd23f', 'center');
  text(ctx, '3D kart racing · 3 laps · item pickups · health & 3 lives', w / 2, h * 0.13 + 56, 21, '#eaffef', 'center');
  text(ctx, 'PICK YOUR KART', w / 2, h * 0.52 - 34, 22, '#fff', 'center');
  const layout = menuLayout(w, h);
  layout.cards.forEach((card, i) => {
    const locked = card.skin.locked && !race.unlocked;
    const selected = race.skinIdx === i;
    panel(ctx, card.x, card.y, card.w, card.h, selected ? 'rgba(255,210,63,0.92)' : 'rgba(10,24,18,0.78)');
    const ghost = { x: card.x + card.w / 2, y: card.y + 46, angle: -0.5, boost: 0, shield: 0, slot: i,
      color: card.skin.color, dark: card.skin.dark, accent: card.skin.accent, name: '', isPlayer: false };
    ctx.globalAlpha = locked ? 0.45 : 1;
    drawKart(ctx, ghost, time, 1.05);
    ctx.globalAlpha = 1;
    text(ctx, locked ? '🔒 LOCKED' : card.skin.name, card.x + card.w / 2, card.y + 96, 16,
      selected ? '#17202a' : '#fff', 'center');
    if (locked) text(ctx, card.skin.unlockText, card.x + card.w / 2, card.y + 116, 11.5, '#ffd23f', 'center');
    if (selected) text(ctx, '✓ SELECTED', card.x + card.w / 2, card.y + 116, 12, '#7a2e00', 'center');
  });
  const s = layout.start;
  const pulse = 1 + Math.sin(time * 4) * 0.02;
  ctx.save(); ctx.translate(w / 2, s.y + s.h / 2); ctx.scale(pulse, pulse); ctx.translate(-w / 2, -(s.y + s.h / 2));
  ctx.fillStyle = '#e63b2e'; rr(ctx, s.x, s.y, s.w, s.h, 18); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; rr(ctx, s.x, s.y, s.w, s.h, 18); ctx.stroke();
  text(ctx, '🏁  START RACE', w / 2, s.y + s.h / 2 + 2, 34, '#fff', 'center');
  ctx.restore();
  // controls strip
  const cy = Math.min(h - 58, s.y + s.h + 52);
  panel(ctx, w / 2 - Math.min(560, w / 2 - 12), cy - 26, Math.min(1120, w - 24), 52, 'rgba(10,24,18,0.66)');
  text(ctx, 'W drive · A/D steer · SHIFT drift for boost · SPACE item · R reset · P pause',
    w / 2, cy, Math.min(19, w / 46), '#eaffef', 'center');
  if (race.unlocked) text(ctx, '★ Golden Comet unlocked — nice driving!', w / 2, h * 0.13 + 92, 18, '#ffd23f', 'center');
}

function drawCountdown(ctx, race, w, h) {
  const n = Math.ceil(race.count);
  const frac = race.count - Math.floor(race.count);
  ctx.save();
  ctx.translate(w / 2, h * 0.36);
  const scale = 1 + frac * 0.55;
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, frac * 2.2);
  text(ctx, race.count > 0.05 ? String(n) : 'GO!', 0, 0, 130, race.count > 0.05 ? '#fff' : '#3fbf5a', 'center');
  ctx.restore();
  text(ctx, 'Hold W… release on GO for a rocket start!', w / 2, h * 0.36 + 105, 22, '#fff', 'center');
}

function drawPause(ctx, w, h) {
  ctx.fillStyle = 'rgba(6,16,10,0.62)'; ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 260, h / 2 - 210, 520, 420);
  text(ctx, '⏸ PAUSED', w / 2, h / 2 - 158, 44, '#ffd23f', 'center');
  CONTROLS.forEach(([key, what], i) => {
    text(ctx, key, w / 2 - 226, h / 2 - 96 + i * 34, 18, '#ffd23f');
    text(ctx, what, w / 2 - 30, h / 2 - 96 + i * 34, 18, '#fff');
  });
  text(ctx, 'P / ESC to resume · R back on track', w / 2, h / 2 + 178, 17, '#cfe8d4', 'center');
}

function drawResults(ctx, race, w, h, time) {
  ctx.fillStyle = 'rgba(8,22,14,0.58)'; ctx.fillRect(0, 0, w, h);
  const p = race.player;
  text(ctx, p.place === 1 ? '🏆 YOU WIN!' : `🏁 ${ordinal(p.place)} PLACE`, w / 2, h * 0.12, 62,
    p.place === 1 ? '#ffd23f' : '#fff', 'center');
  text(ctx, `Your time ${fmtTime(p.finishTime)}${race.bestLap ? ` · best lap ${fmtTime(race.bestLap)}` : ''}`,
    w / 2, h * 0.12 + 52, 22, '#eaffef', 'center');
  if (race.justUnlocked)
    text(ctx, '★ NEW KART UNLOCKED: Golden Comet — pick it on the title screen!', w / 2, h * 0.12 + 90, 21, '#ffd23f', 'center');
  // podium: top three karts on steps
  const order = race.standings;
  const steps = [
    { kart: order[1], x: w / 2 - 190, top: h * 0.52, label: '2nd' },
    { kart: order[0], x: w / 2, top: h * 0.42, label: '1st' },
    { kart: order[2], x: w / 2 + 190, top: h * 0.58, label: '3rd' },
  ];
  for (const step of steps) {
    if (!step.kart) continue;
    ctx.fillStyle = step.label === '1st' ? '#f7c948' : step.label === '2nd' ? '#c8ccd2' : '#d08a4e';
    rr(ctx, step.x - 78, step.top, 156, h * 0.82 - step.top, 10); ctx.fill();
    text(ctx, step.label, step.x, step.top + 34, 34, '#17202a', 'center');
    const bob = Math.abs(Math.sin(time * 5 + step.x)) * 7;
    drawKart(ctx, { ...step.kart, x: step.x, y: step.top - 34 - bob, angle: -Math.PI / 2 }, time, 1.25);
    text(ctx, step.kart.name, step.x, step.top - 86 - bob, 21, '#fff', 'center');
  }
  // full classification
  panel(ctx, w / 2 - 250, h * 0.84, 500, 44 + order.length * 4, 'rgba(10,24,18,0.7)');
  text(ctx, order.map((k, i) => `${i + 1}. ${k.name}`).join('   '), w / 2, h * 0.84 + 24, 18, '#fff', 'center');
  text(ctx, 'ENTER / click — race again      ESC — title screen', w / 2, h - 34, 19, '#ffd23f', 'center');
}

function drawGameOver(ctx, race, w, h) {
  ctx.fillStyle = 'rgba(30,6,6,0.62)'; ctx.fillRect(0, 0, w, h);
  text(ctx, '💥 GAME OVER', w / 2, h * 0.3, 68, '#ff4d4d', 'center');
  text(ctx, 'Your kart is wrecked — all 3 lives lost.', w / 2, h * 0.3 + 62, 24, '#fff', 'center');
  text(ctx, `You reached lap ${Math.min(race.player.lap, LAPS)} of ${LAPS} · ${ordinal(race.player.place)} place`,
    w / 2, h * 0.3 + 104, 21, '#ffd23f', 'center');
  text(ctx, 'Tip: red-cross pickups repair 50 health. Shields block hits.',
    w / 2, h * 0.3 + 146, 19, '#cfe8d4', 'center');
  text(ctx, 'ENTER / click — race again      ESC — title screen', w / 2, h - 44, 20, '#ffd23f', 'center');
}

export function drawScene(ctx, race, w, h, time) {
  // Third-person 3D view from behind the player's kart.
  drawWorld3d(ctx, race, w, h, time);
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.46, w / 2, h / 2, Math.max(w, h) * 0.74);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,20,10,0.26)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);

  if (race.phase === 'menu') drawMenu(ctx, race, w, h, time);
  else if (race.phase === 'finish') drawResults(ctx, race, w, h, time);
  else if (race.phase === 'gameover') { drawHud(ctx, race, w, h); drawGameOver(ctx, race, w, h); }
  else {
    drawHud(ctx, race, w, h);
    if (race.phase === 'countdown') drawCountdown(ctx, race, w, h);
    if (race.phase === 'pause') drawPause(ctx, w, h);
  }
}

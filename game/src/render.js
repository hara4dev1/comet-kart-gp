// All drawing: the Palm Loop circuit, vector karts with drift smoke and
// boost flames, HUD (lap, place, time, speed, item, standings, minimap),
// the title / paint-shop menu, countdown, pause and the results podium.
import { TRACK_HALF, LAPS, ITEMS, SKINS, CONTROLS } from './config.js';
import { points, scenery, boostPads, shortcut, at, posAt, SAMPLES, WORLD } from './track.js';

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

// ---------- world ----------
function drawGround(ctx, cam) {
  const g = ctx.createLinearGradient(0, cam.y - 900, 0, cam.y + 900);
  g.addColorStop(0, '#3d9e4f'); g.addColorStop(1, '#2c7a3c');
  ctx.fillStyle = g;
  ctx.fillRect(WORLD.minX, WORLD.minY, WORLD.maxX - WORLD.minX, WORLD.maxY - WORLD.minY);
  // mown checker stripes
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  const cell = 170;
  for (let x = Math.floor(WORLD.minX / cell); x * cell < WORLD.maxX; x++)
    for (let y = Math.floor(WORLD.minY / cell); y * cell < WORLD.maxY; y++)
      if ((x + y) % 2 === 0) ctx.fillRect(x * cell, y * cell, cell, cell);
  // lake in the infield
  ctx.fillStyle = '#2fa8c9';
  ctx.beginPath(); ctx.ellipse(-60, -60, 300, 190, 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(-140, -120, 130, 46, 0.4, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e8d9a0'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.ellipse(-60, -60, 308, 198, 0.4, 0, 7); ctx.stroke();
}

function ribbon(ctx, width, style, dash = null) {
  ctx.beginPath();
  points.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.lineWidth = width; ctx.strokeStyle = style;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.stroke(); ctx.setLineDash([]);
}

function drawTrack(ctx, time) {
  // dirt shortcut under the asphalt edges
  ctx.strokeStyle = '#b98a52'; ctx.lineWidth = 96; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(shortcut.ax, shortcut.ay); ctx.lineTo(shortcut.bx, shortcut.by); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,60,30,0.5)'; ctx.lineWidth = 5; ctx.setLineDash([16, 22]);
  ctx.beginPath(); ctx.moveTo(shortcut.ax, shortcut.ay); ctx.lineTo(shortcut.bx, shortcut.by); ctx.stroke();
  ctx.setLineDash([]);
  ribbon(ctx, TRACK_HALF * 2 + 34, '#274d2e');                    // grass verge shadow
  ribbon(ctx, TRACK_HALF * 2 + 18, '#e8e4da');                    // curb base
  ribbon(ctx, TRACK_HALF * 2 + 18, '#d63a2e', [46, 46]);          // red curb blocks
  ribbon(ctx, TRACK_HALF * 2, '#3c4148');                         // asphalt
  ribbon(ctx, TRACK_HALF * 2 - 26, '#454b54');                    // worn racing surface
  ribbon(ctx, 5, 'rgba(255,255,255,0.75)', [34, 40]);             // centre dashes
  // boost pads
  for (const pad of boostPads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(time * 6) * 0.25;
    ctx.fillStyle = `rgba(255,150,30,${0.85 * pulse})`;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 30 - 12, -52); ctx.lineTo(i * 30 + 14, 0); ctx.lineTo(i * 30 - 12, 52);
      ctx.lineTo(i * 30 - 26, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // start / finish checker line + gantry
  const s = at(0);
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.ty, s.tx));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 12; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#14161a' : '#f4f4f4';
    ctx.fillRect(-18 + r * 13, -TRACK_HALF + c * (TRACK_HALF * 2 / 12), 13, TRACK_HALF * 2 / 12);
  }
  ctx.restore();
  for (const side of [-1, 1]) {
    const p = posAt(0, side * (TRACK_HALF + 26));
    ctx.fillStyle = '#22262e'; ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, 7); ctx.fill();
  }
  const banner = posAt(13, 0);   // gantry just past the line, checker stays visible
  ctx.save(); ctx.translate(banner.x, banner.y); ctx.rotate(banner.angle);
  ctx.fillStyle = 'rgba(16,20,28,0.92)'; rr(ctx, -26, -TRACK_HALF - 30, 52, (TRACK_HALF + 30) * 2, 10); ctx.fill();
  ctx.rotate(Math.PI / 2);
  text(ctx, '★ COMET KART GP ★', 0, 0, 30, '#ffd23f', 'center');
  ctx.restore();
}

function drawScenery(ctx, time) {
  for (const s of scenery) {
    ctx.save(); ctx.translate(s.x, s.y);
    if (s.kind === 'palm') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(10, 12, s.r * 0.9, s.r * 0.5, 0.6, 0, 7); ctx.fill();
      ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8, -s.r * 0.5, 16, -s.r * 0.8); ctx.stroke();
      ctx.translate(16, -s.r * 0.8);
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2 + s.seed + Math.sin(time * 1.3 + s.seed) * 0.05;
        ctx.strokeStyle = i % 2 ? '#2f9e4f' : '#37b558'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.cos(a) * s.r, Math.sin(a) * s.r * 0.6 - 8,
          Math.cos(a) * s.r * 1.5, Math.sin(a) * s.r * 0.9 + 14);
        ctx.stroke();
      }
      ctx.fillStyle = '#6e4f22'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill();
    } else if (s.kind === 'pine') {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.ellipse(8, 10, s.r, s.r * 0.55, 0.5, 0, 7); ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = ['#1e6b34', '#258544', '#2f9e4f'][i];
        ctx.beginPath(); ctx.arc(0, -i * s.r * 0.34, s.r * (1 - i * 0.26), 0, 7); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(-s.r * 0.3, -s.r * 0.75, s.r * 0.28, 0, 7); ctx.fill();
    } else if (s.kind === 'rock') {
      ctx.fillStyle = '#8d9299';
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2, rad = s.r * (0.7 + 0.3 * Math.sin(s.seed + i * 2.4));
        i === 0 ? ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad * 0.75)
                : ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad * 0.75);
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath(); ctx.ellipse(-s.r * 0.25, -s.r * 0.3, s.r * 0.4, s.r * 0.22, -0.5, 0, 7); ctx.fill();
    } else if (s.kind === 'bush') {
      ctx.fillStyle = '#2c8a44';
      for (const [dx, dy, r] of [[0, 0, 1], [-0.7, 0.3, 0.7], [0.7, 0.3, 0.75]]) {
        ctx.beginPath(); ctx.arc(dx * s.r, dy * s.r, r * s.r * 0.8, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#ff7eb6';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(Math.sin(s.seed + i * 2.7) * s.r * 0.8, Math.cos(s.seed + i * 1.9) * s.r * 0.5, 3.4, 0, 7);
        ctx.fill();
      }
    } else if (s.kind === 'tent') {
      ctx.rotate(s.angle || 0);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-52, -34, 112, 76);
      ctx.fillStyle = ['#e63b2e', '#2e9be6', '#f5a623', '#9b4de6'][Math.floor(s.seed) % 4];
      rr(ctx, -56, -40, 112, 80, 8); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = -2; i <= 2; i++) ctx.fillRect(i * 22 - 5, -40, 10, 80);
      text(ctx, 'GP', 0, 2, 30, '#17202a', 'center');
    } else if (s.kind === 'stand') {
      ctx.rotate(s.angle || 0);
      ctx.fillStyle = '#2a2f38'; rr(ctx, -150, -70, 300, 140, 12); ctx.fill();
      const crowd = ['#ffd23f', '#ff7eb6', '#39c2ff', '#ffffff', '#3fbf5a', '#ff8a1e'];
      for (let row = 0; row < 5; row++) for (let i = 0; i < 26; i++) {
        ctx.fillStyle = crowd[(i * 7 + row * 3) % crowd.length];
        const bounce = Math.sin(time * 5 + i * 1.7 + row) * 2.4;
        ctx.beginPath(); ctx.arc(-138 + i * 11, -48 + row * 24 + bounce, 4.2, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#e63b2e'; rr(ctx, -158, -92, 316, 26, 8); ctx.fill();
      text(ctx, 'PALM LOOP GRANDSTAND', 0, -78, 19, '#fff', 'center');
    }
    ctx.restore();
  }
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

function drawItems(ctx, race, time) {
  for (const box of race.boxes) {
    if (box.taken > 0) continue;
    const bob = Math.sin(time * 3 + box.spin) * 4;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(box.spin) * 0.35);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 22 - bob, 17, 6, 0, 0, 7); ctx.fill();
    const grad = ctx.createLinearGradient(-18, -18, 18, 18);
    grad.addColorStop(0, '#ffe45e'); grad.addColorStop(0.5, '#ffb020'); grad.addColorStop(1, '#ff7e1e');
    ctx.fillStyle = grad; rr(ctx, -18, -18, 36, 36, 8); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; rr(ctx, -18, -18, 36, 36, 8); ctx.stroke();
    text(ctx, '?', 0, 1, 27, '#7a3b00', 'center');
    ctx.restore();
  }
  for (const peel of race.peels) {
    ctx.save(); ctx.translate(peel.x, peel.y);
    ctx.fillStyle = '#ffd23f';
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 2 + 0.4);
      ctx.beginPath(); ctx.ellipse(9, 0, 11, 4.6, 0.5, 0, 7); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = '#e0a800'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill();
    ctx.restore();
  }
  for (const r of race.rockets) {
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.angle);
    ctx.fillStyle = '#e8ecf2'; rr(ctx, -14, -6, 26, 12, 6); ctx.fill();
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.moveTo(12, -6); ctx.lineTo(24, 0); ctx.lineTo(12, 6); ctx.closePath(); ctx.fill();
    rr(ctx, -16, -13, 9, 7, 2); ctx.fill(); rr(ctx, -16, 6, 9, 7, 2); ctx.fill();
    ctx.fillStyle = '#ff8a1e';
    ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(-30 - Math.sin(time * 40) * 6, 0);
    ctx.lineTo(-14, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * (p.alpha ?? 0.8);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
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
    text(ctx, 'SPACE to use', 92, h - 38, 13, '#cfe8d4');
  } else {
    text(ctx, 'NO ITEM', 114, h - 62, 20, '#8fae97', 'center');
    text(ctx, 'grab a ? box', 114, h - 38, 13, '#8fae97', 'center');
  }
  if (p.shield > 0) text(ctx, '◉ SHIELD UP', 114, h - 286, 17, '#39c2ff', 'center');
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
  text(ctx, 'Three laps of Palm Loop · five rivals · one very shiny trophy', w / 2, h * 0.13 + 56, 21, '#eaffef', 'center');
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

export function drawScene(ctx, race, w, h, time) {
  const cam = race.cam;
  ctx.fillStyle = '#2c7a3c'; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, cam);
  drawTrack(ctx, time);
  drawScenery(ctx, time);
  drawItems(ctx, race, time);
  drawParticles(ctx, race.particles);
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, time);
  ctx.restore();
  // soft vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,20,10,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);

  if (race.phase === 'menu') drawMenu(ctx, race, w, h, time);
  else if (race.phase === 'finish') drawResults(ctx, race, w, h, time);
  else {
    drawHud(ctx, race, w, h);
    if (race.phase === 'countdown') drawCountdown(ctx, race, w, h);
    if (race.phase === 'pause') drawPause(ctx, w, h);
  }
}

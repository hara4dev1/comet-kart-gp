// True 3D third-person renderer: a perspective camera sits behind and
// above the player's kart and projects the Palm Loop circuit, rival
// karts (as shaded 3D boxes with drivers), floating item-pickup cubes,
// health pickups, trees, tents and the grandstand every frame.
// Pure canvas projection — no engine, no assets, works offline.
import { TRACK_HALF } from './config.js';
import { at, posAt, scenery, boostPads, SAMPLES } from './track.js';

const FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';

export function makeCamera(race, w, h) {
  const p = race.player;
  const ang = race.camAngle ?? p.angle;
  const fx = Math.cos(ang), fy = Math.sin(ang);
  const dist = race.phase === 'menu' ? 225 : 178;
  const height = race.phase === 'menu' ? 104 : 94;
  const cam = { x: p.x - fx * dist, y: p.y - fy * dist, z: height };
  const look = { x: p.x + fx * 150, y: p.y + fy * 150, z: 6 };
  let f = [look.x - cam.x, look.y - cam.y, look.z - cam.z];
  const fl = Math.hypot(...f); f = f.map((v) => v / fl);
  // Screen-right in the z-up world: heading east, right hand is +y.
  const r = [-Math.sin(ang), Math.cos(ang), 0];
  const u = [
    f[1] * r[2] - f[2] * r[1],
    f[2] * r[0] - f[0] * r[2],
    f[0] * r[1] - f[1] * r[0],
  ];
  const focal = h * 0.92;
  return {
    cam, f, r, u, focal, w, h,
    project(x, y, z = 0) {
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
      const cz = dx * f[0] + dy * f[1] + dz * f[2];
      if (cz < 7) return null;
      const cx = dx * r[0] + dy * r[1] + dz * r[2];
      const cy = dx * u[0] + dy * u[1] + dz * u[2];
      return { x: w / 2 + (cx / cz) * focal, y: h * 0.52 - (cy / cz) * focal, z: cz, s: focal / cz };
    },
  };
}

function poly(ctx, cam, pts, fill, stroke = null) {
  const ps = pts.map(([x, y, z]) => cam.project(x, y, z || 0));
  if (ps.some((p) => !p)) return false;
  ctx.beginPath();
  ps.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.4; ctx.stroke(); }
  return true;
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f), g = Math.min(255, ((n >> 8) & 255) * f),
    b = Math.min(255, (n & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

// A shaded 3D box centred at (x,y) with heading, size len×wid×hei, base z.
function box3d(ctx, cam, x, y, z, angle, len, wid, hei, color, topColor = null) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const corner = (lx, ly, lz) => [x + lx * c - ly * s, y + lx * s + ly * c, z + lz];
  const v = [
    corner(-len / 2, -wid / 2, 0), corner(len / 2, -wid / 2, 0),
    corner(len / 2, wid / 2, 0), corner(-len / 2, wid / 2, 0),
    corner(-len / 2, -wid / 2, hei), corner(len / 2, -wid / 2, hei),
    corner(len / 2, wid / 2, hei), corner(-len / 2, wid / 2, hei),
  ];
  const faces = [
    { idx: [4, 5, 6, 7], f: 1.18, col: topColor || color },   // top
    { idx: [1, 2, 6, 5], f: 0.92 },                            // front
    { idx: [0, 3, 7, 4], f: 0.62 },                            // back
    { idx: [2, 3, 7, 6], f: 0.8 },                             // side
    { idx: [0, 1, 5, 4], f: 0.72 },                            // side
  ];
  const drawn = faces.map((face) => {
    const ps = face.idx.map((i) => cam.project(...v[i]));
    return { face, ps, depth: ps.reduce((a, p) => a + (p ? p.z : 0), 0) };
  }).filter((d) => d.ps.every(Boolean)).sort((a, b) => b.depth - a.depth);
  for (const { face, ps } of drawn) {
    ctx.beginPath();
    ps.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.fillStyle = shade(face.col || color, face.f);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.stroke();
  }
}

function drawSky(ctx, race, w, h, time) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.55);
  g.addColorStop(0, '#3a9bdc'); g.addColorStop(0.7, '#8fd3f4'); g.addColorStop(1, '#d8f3ff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // sun + clouds drift with camera heading for parallax
  const par = -(race.camAngle || 0) * 160;
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(w * 0.82 + (par % 60), h * 0.13, 34, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 317 + par * (0.4 + i * 0.07)) % (w + 320) + w + 320) % (w + 320) - 160;
    const cy = 34 + (i % 4) * 38, s = 0.7 + (i % 3) * 0.35;
    for (const [dx, dy, r] of [[0, 0, 30], [-30, 6, 22], [30, 6, 24], [0, -12, 24]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx * s, cy + dy * s, r * s, r * 0.55 * s, 0, 0, 7); ctx.fill();
    }
  }
  // distant hills
  ctx.fillStyle = '#5da86b';
  ctx.beginPath(); ctx.moveTo(0, h * 0.46);
  for (let x = 0; x <= w; x += 40)
    ctx.lineTo(x, h * 0.46 - Math.abs(Math.sin((x + par * 1.6) * 0.006)) * h * 0.13 - 8);
  ctx.lineTo(w, h * 0.52); ctx.lineTo(0, h * 0.52); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3d9e4f'; ctx.fillRect(0, h * 0.46, w, h * 0.54);
}

function drawTrack3d(ctx, cam, race, time) {
  const p = race.player;
  const start = p.index - 16, span = 250;
  for (let d = span; d >= 0; d--) {
    const idx = start + d;
    const a = at(idx), b = at(idx + 1);
    const quad = (latA, latB, z = 0) => [
      [a.x + a.nx * latA, a.y + a.ny * latA, z], [b.x + b.nx * latA, b.y + b.ny * latA, z],
      [b.x + b.nx * latB, b.y + b.ny * latB, z], [a.x + a.nx * latB, a.y + a.ny * latB, z],
    ];
    const band = Math.floor(((idx % SAMPLES) + SAMPLES) % SAMPLES / 6) % 2;
    poly(ctx, cam, quad(-470, 470), band ? '#37934a' : '#3d9e4f');                    // grass
    poly(ctx, cam, quad(-TRACK_HALF - 16, TRACK_HALF + 16),
      Math.floor((((idx % SAMPLES) + SAMPLES) % SAMPLES) / 4) % 2 ? '#d63a2e' : '#f0ece2'); // curbs
    poly(ctx, cam, quad(-TRACK_HALF, TRACK_HALF), band ? '#3c4148' : '#424852');      // asphalt
    poly(ctx, cam, quad(-TRACK_HALF + 4, -TRACK_HALF + 11), 'rgba(255,255,255,0.85)');
    poly(ctx, cam, quad(TRACK_HALF - 11, TRACK_HALF - 4), 'rgba(255,255,255,0.85)');
    if ((((idx % SAMPLES) + SAMPLES) % SAMPLES) % 8 < 4)
      poly(ctx, cam, quad(-3.4, 3.4, 0.4), 'rgba(255,255,255,0.8)');                  // centre dash
    const realIdx = ((idx % SAMPLES) + SAMPLES) % SAMPLES;
    if (realIdx < 3) {                                                                // start checker
      for (let cix = 0; cix < 8; cix++) {
        const lat0 = -TRACK_HALF + cix * (TRACK_HALF * 2 / 8);
        poly(ctx, cam, quad(lat0, lat0 + TRACK_HALF * 2 / 8, 0.6),
          (cix + realIdx) % 2 ? '#14161a' : '#f4f4f4');
      }
    }
  }
  // boost pads
  for (const pad of boostPads) {
    const rel = ((pad.index - p.index) % SAMPLES + SAMPLES) % SAMPLES;
    if (rel > 250) continue;
    const c = Math.cos(pad.angle), s = Math.sin(pad.angle);
    const pt = (lx, ly) => [pad.x + lx * c - ly * s, pad.y + lx * s + ly * c, 0.8];
    poly(ctx, cam, [pt(-34, -54), pt(38, 0), pt(-34, 54), pt(-12, 0)],
      `rgba(255,150,30,${0.75 + Math.sin(time * 6) * 0.2})`);
  }
  // start gantry when in view
  const rel0 = ((0 - p.index) % SAMPLES + SAMPLES) % SAMPLES;
  if (rel0 < 250 || rel0 > SAMPLES - 30) {
    for (const side of [-1, 1]) {
      const post = posAt(13, side * (TRACK_HALF + 22));
      box3d(ctx, cam, post.x, post.y, 0, post.angle, 12, 12, 118, '#22262e');
    }
    const mid = posAt(13, 0);
    box3d(ctx, cam, mid.x, mid.y, 96, mid.angle + Math.PI / 2, (TRACK_HALF + 26) * 2, 10, 34, '#17202a', '#e63b2e');
    const label = cam.project(mid.x, mid.y, 113);
    if (label && label.z < 900) {
      ctx.font = `${Math.max(11, label.s * 17)}px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffd23f';
      ctx.fillText('★ COMET KART GP ★', label.x, label.y);
    }
  }
}

function drawKart3d(ctx, cam, k, time) {
  const base = cam.project(k.x, k.y, 0);
  if (!base || base.z > 1500 || base.z < (k.isPlayer ? 60 : 138)) return;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(base.x, base.y, 30 * base.s, 9 * base.s, 0, 0, 7); ctx.fill();
  if (k.boost > 0) {
    const bx = k.x - Math.cos(k.angle) * 34, by = k.y - Math.sin(k.angle) * 34;
    const bp = cam.project(bx, by, 12);
    if (bp) {
      const grad = ctx.createRadialGradient(bp.x, bp.y, 1, bp.x, bp.y, 26 * bp.s);
      grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.45, '#ff8a1e'); grad.addColorStop(1, 'rgba(255,60,30,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(bp.x, bp.y, 26 * bp.s, 0, 7); ctx.fill();
    }
  }
  const c = Math.cos(k.angle), s = Math.sin(k.angle);
  const atLocal = (lx, ly) => [k.x + lx * c - ly * s, k.y + lx * s + ly * c];
  for (const [lx, ly] of [[17, -19], [17, 19], [-17, -20], [-17, 20]]) {
    const [wx, wy] = atLocal(lx, ly);
    box3d(ctx, cam, wx, wy, 0, k.angle, 17, 11, 17, '#14161a', '#2a2f38');
  }
  box3d(ctx, cam, k.x, k.y, 7, k.angle, 54, 36, 15, k.color, shade(k.color, 1.15));       // body
  const [nx, ny] = atLocal(24, 0);
  box3d(ctx, cam, nx, ny, 10, k.angle, 16, 24, 9, k.accent);                                // nose
  const [sx, sy] = atLocal(-27, 0);
  box3d(ctx, cam, sx, sy, 24, k.angle, 7, 46, 8, k.dark, k.accent);                         // spoiler
  const [cx2, cy2] = atLocal(-6, 0);
  box3d(ctx, cam, cx2, cy2, 20, k.angle, 24, 26, 12, '#22262e');                            // cockpit
  const helm = cam.project(...atLocal(-2, 0), 44);
  if (helm) {                                                                               // driver helmet
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(helm.x, helm.y, 11.5 * helm.s, 0, 7); ctx.fill();
    ctx.fillStyle = k.accent;
    ctx.beginPath(); ctx.arc(helm.x, helm.y, 11.5 * helm.s, Math.PI * 1.08, Math.PI * 1.92); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(helm.x - 3.4 * helm.s, helm.y - 4 * helm.s, 3 * helm.s, 0, 7); ctx.fill();
  }
  if (k.shield > 0) {
    const sp = cam.project(k.x, k.y, 26);
    if (sp) {
      ctx.strokeStyle = `rgba(90,210,255,${0.7 + Math.sin(time * 7) * 0.25})`;
      ctx.lineWidth = Math.max(2, 3 * sp.s);
      ctx.beginPath(); ctx.arc(sp.x, sp.y, 40 * sp.s, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(90,210,255,0.12)';
      ctx.beginPath(); ctx.arc(sp.x, sp.y, 40 * sp.s, 0, 7); ctx.fill();
    }
  }
  if (k.invuln > 0 && Math.floor(time * 9) % 2 === 0) {
    const sp = cam.project(k.x, k.y, 30);
    if (sp) { ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, 44 * sp.s, 0, 7); ctx.stroke(); }
  }
  // name tag + mini health bar over rivals
  const tag = cam.project(k.x, k.y, 72);
  if (tag && !k.isPlayer && tag.z < 1050 && tag.z > 190) {
    ctx.font = `700 ${Math.min(19, Math.max(10, 13 * tag.s))}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const wdt = ctx.measureText(k.name).width + 14;
    ctx.fillStyle = k.isPlayer ? 'rgba(160,30,20,0.88)' : 'rgba(10,20,16,0.68)';
    ctx.beginPath(); ctx.roundRect(tag.x - wdt / 2, tag.y - 11, wdt, 22, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(k.name, tag.x, tag.y + 1);
    const bw = Math.min(64, Math.max(30, 52 * tag.s));
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(tag.x - bw / 2, tag.y + 14, bw, 6);
    ctx.fillStyle = k.health > 45 ? '#3fbf5a' : k.health > 22 ? '#ffd23f' : '#ff4d4d';
    ctx.fillRect(tag.x - bw / 2, tag.y + 14, bw * Math.max(0, k.health) / 100, 6);
  }
}

function drawPickup3d(ctx, cam, box, time, kind) {
  const bob = Math.sin(time * 3.2 + (box.spin || 0)) * 5;
  const shadow = cam.project(box.x, box.y, 0);
  if (!shadow || shadow.z > 1300 || shadow.z < 178) return;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(shadow.x, shadow.y, 19 * shadow.s, 6 * shadow.s, 0, 0, 7); ctx.fill();
  const spin = time * 1.9 + (box.spin || 0);
  if (kind === 'item') {
    box3d(ctx, cam, box.x, box.y, 20 + bob, spin, 34, 34, 34, '#ffb020', '#ffe45e');
    const label = cam.project(box.x, box.y, 40 + bob);
    if (label) {
      ctx.font = `${Math.min(40, Math.max(12, 26 * label.s))}px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#7a3b00'; ctx.fillText('?', label.x, label.y);
    }
  } else {
    box3d(ctx, cam, box.x, box.y, 16 + bob, spin, 30, 30, 30, '#e63b2e', '#ff6b5e');
    const label = cam.project(box.x, box.y, 34 + bob);
    if (label) {
      ctx.font = `${Math.min(36, Math.max(12, 24 * label.s))}px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff'; ctx.fillText('+', label.x, label.y);
    }
  }
}

function drawScenery3d(ctx, cam, race, time) {
  const items = [];
  for (const s of scenery) {
    const p = cam.project(s.x, s.y, 0);
    if (!p || p.z > 1450 || p.x < -260 || p.x > cam.w + 260) continue;
    items.push({ s, p });
  }
  items.sort((a, b) => b.p.z - a.p.z);
  for (const { s, p } of items) {
    if (s.kind === 'palm' || s.kind === 'pine' || s.kind === 'bush') {
      const trunkH = (s.kind === 'bush' ? 8 : 52) * p.s;
      ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = Math.max(2, 6 * p.s); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 7 * p.s, p.y - trunkH); ctx.stroke();
      const cx = p.x + 7 * p.s, cy = p.y - trunkH;
      if (s.kind === 'palm') {
        for (let i = 0; i < 7; i++) {
          const a = i / 7 * Math.PI * 2 + s.seed;
          ctx.strokeStyle = i % 2 ? '#2f9e4f' : '#37b558';
          ctx.lineWidth = Math.max(2, 5 * p.s);
          ctx.beginPath(); ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo(cx + Math.cos(a) * s.r * 1.5 * p.s, cy - 20 * p.s,
            cx + Math.cos(a) * s.r * 2.1 * p.s, cy + 16 * p.s);
          ctx.stroke();
        }
      } else {
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = ['#1e6b34', '#258544', '#2f9e4f'][i];
          ctx.beginPath();
          ctx.arc(cx, cy - i * s.r * 0.85 * p.s, s.r * (1.25 - i * 0.3) * p.s, 0, 7);
          ctx.fill();
        }
      }
    } else if (s.kind === 'rock') {
      box3d(ctx, cam, s.x, s.y, 0, s.seed, s.r * 1.7, s.r * 1.3, s.r * 0.9, '#8d9299', '#aeb4bb');
    } else if (s.kind === 'tent') {
      box3d(ctx, cam, s.x, s.y, 0, s.angle || 0, 104, 72, 44,
        ['#e63b2e', '#2e9be6', '#f5a623', '#9b4de6'][Math.floor(s.seed) % 4]);
    } else if (s.kind === 'stand') {
      box3d(ctx, cam, s.x, s.y, 0, s.angle || 0, 290, 110, 86, '#2a2f38', '#e63b2e');
      const top = cam.project(s.x, s.y, 96);
      if (top && top.z < 1200 && top.z > 330) {
        ctx.font = `${Math.min(24, Math.max(10, 17 * top.s))}px ${FONT}`;
        ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
        ctx.fillText('PALM LOOP GRANDSTAND', top.x, top.y);
      }
    }
  }
}

export function drawWorld3d(ctx, race, w, h, time) {
  drawSky(ctx, race, w, h, time);
  const cam = makeCamera(race, w, h);
  drawTrack3d(ctx, cam, race, time);
  drawScenery3d(ctx, cam, race, time);
  // pickups, hazards and karts far-to-near
  const objs = [];
  for (const box of race.boxes) if (box.taken <= 0) objs.push({ kind: 'item', o: box });
  for (const rep of race.repairs || []) if (rep.taken <= 0) objs.push({ kind: 'repair', o: rep });
  for (const peel of race.peels) objs.push({ kind: 'peel', o: peel });
  for (const r of race.rockets) objs.push({ kind: 'rocket', o: r });
  for (const k of race.karts) objs.push({ kind: 'kart', o: k });
  for (const item of objs) {
    const p = cam.project(item.o.x, item.o.y, 0);
    item.depth = p ? p.z : 99999;
  }
  objs.sort((a, b) => b.depth - a.depth);
  for (const { kind, o } of objs) {
    if (kind === 'item' || kind === 'repair') drawPickup3d(ctx, cam, o, time, kind);
    else if (kind === 'kart') drawKart3d(ctx, cam, o, time);
    else if (kind === 'peel') {
      const p = cam.project(o.x, o.y, 4);
      if (p && p.z < 1200) {
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 15 * p.s, 7 * p.s, 0.4, 0, 7); ctx.fill();
        ctx.fillStyle = '#e0a800';
        ctx.beginPath(); ctx.arc(p.x, p.y - 3 * p.s, 5 * p.s, 0, 7); ctx.fill();
      }
    } else if (kind === 'rocket') {
      box3d(ctx, cam, o.x, o.y, 18, o.angle, 34, 13, 13, '#e8ecf2', '#ff4d6d');
      const p = cam.project(o.x - Math.cos(o.angle) * 26, o.y - Math.sin(o.angle) * 26, 24);
      if (p) {
        ctx.fillStyle = 'rgba(255,138,30,0.9)';
        ctx.beginPath(); ctx.arc(p.x, p.y, 11 * p.s, 0, 7); ctx.fill();
      }
    }
  }
  // particles (drift smoke, sparks)
  for (const pt of race.particles) {
    const p = cam.project(pt.x, pt.y, 14);
    if (!p || p.z > 1100) continue;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife) * (pt.alpha ?? 0.8);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.5, pt.r * p.s), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // damage flash
  if (race.damageFlash > 0) {
    ctx.fillStyle = `rgba(220,30,20,${Math.min(0.34, race.damageFlash * 0.4)})`;
    ctx.fillRect(0, 0, w, h);
  }
}

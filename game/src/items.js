// Item boxes and their payloads: turbo, shield, peel and a homing rocket.
// The draw is catch-up weighted — leaders get defence, trailers get speed.
import { KART_RADIUS, MAX_HEALTH } from './config.js';
import { damageKart } from './karts.js';

export function drawItem(place, total) {
  const t = total <= 1 ? 0 : (place - 1) / (total - 1);   // 0 leader … 1 last
  const table = [
    ['peel', 0.34 - t * 0.2],
    ['shield', 0.3 - t * 0.12],
    ['turbo', 0.24 + t * 0.3],
    ['rocket', 0.12 + t * 0.34],
  ];
  let roll = Math.random(), acc = 0;
  for (const [name, w] of table) { acc += w; if (roll <= acc) return name; }
  return 'turbo';
}

export function useItem(k, race) {
  if (!k.item || k.spin > 0) return;
  const item = k.item; k.item = null;
  if (item === 'turbo') { k.boost = Math.max(k.boost, 1.5); race.fx.boost(k); }
  if (item === 'shield') { k.shield = 9; race.fx.shield(k); }
  if (item === 'peel') {
    race.peels.push({
      x: k.x - Math.cos(k.angle) * 34, y: k.y - Math.sin(k.angle) * 34,
      owner: k, age: 0, life: 26,
    });
    race.fx.peel(k);
  }
  if (item === 'rocket') {
    const ahead = race.karts.filter((o) => o !== k && !o.finished && o.progress > k.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    race.rockets.push({
      x: k.x + Math.cos(k.angle) * 30, y: k.y + Math.sin(k.angle) * 30,
      angle: k.angle, speed: 520, target: ahead || null, owner: k, life: 7,
    });
    race.fx.rocket(k);
  }
}

function hitKart(k, race, source) {
  if (k.shield > 0) { k.shield = 0; race.fx.shieldPop(k); return; }
  if (k.spin <= 0) {
    k.spin = 1.15; k.boost = 0; k.drift = 0; race.fx.spin(k, source);
    damageKart(k, source === 'rocket' ? 38 : 26, race, source);
  }
}

export function updateItems(race, dt) {
  for (const box of race.boxes) {
    box.spin += dt * 2.4;
    if (box.taken > 0) { box.taken -= dt; continue; }
    for (const k of race.karts) {
      if (k.item || k.finished) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) < KART_RADIUS + 20) {
        k.item = drawItem(k.place, race.karts.length);
        box.taken = 6;
        race.fx.pickup(k);
        break;
      }
    }
  }
  // Health pickups: the red-cross cubes repair whoever drives through.
  for (const rep of race.repairs || []) {
    rep.spin += dt * 2.2;
    if (rep.taken > 0) { rep.taken -= dt; continue; }
    for (const k of race.karts) {
      if (k.finished || k.dead || k.health >= MAX_HEALTH) continue;
      if (Math.hypot(k.x - rep.x, k.y - rep.y) < KART_RADIUS + 22) {
        k.health = Math.min(MAX_HEALTH, k.health + 50);
        rep.taken = 9;
        race.fx.repair(k);
        break;
      }
    }
  }
  for (const peel of race.peels) {
    peel.age += dt;
    for (const k of race.karts) {
      if (peel.age < 0.7 && k === peel.owner) continue;
      if (Math.hypot(k.x - peel.x, k.y - peel.y) < KART_RADIUS + 8) {
        peel.life = 0; hitKart(k, race, 'peel'); break;
      }
    }
  }
  race.peels = race.peels.filter((p) => (p.life -= dt) > 0);

  for (const r of race.rockets) {
    r.life -= dt;
    if (r.target && !r.target.finished) {
      const want = Math.atan2(r.target.y - r.y, r.target.x - r.x);
      let diff = Math.atan2(Math.sin(want - r.angle), Math.cos(want - r.angle));
      r.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
    }
    r.speed = Math.min(760, r.speed + 420 * dt);
    r.x += Math.cos(r.angle) * r.speed * dt;
    r.y += Math.sin(r.angle) * r.speed * dt;
    race.fx.rocketTrail(r);
    for (const k of race.karts) {
      if (k === r.owner) continue;
      if (Math.hypot(k.x - r.x, k.y - r.y) < KART_RADIUS + 10) {
        r.life = 0; hitKart(k, race, 'rocket'); break;
      }
    }
  }
  race.rockets = race.rockets.filter((r) => r.life > 0);

  // AI spends items with a human-ish delay; shields go up early.
  for (const k of race.karts) {
    if (k.isPlayer || !k.item || k.finished) continue;
    k.itemTimer -= dt;
    const eager = k.item === 'shield' || k.item === 'turbo';
    if (k.itemTimer <= 0 || (eager && k.itemTimer <= 1.2)) {
      useItem(k, race);
      k.itemTimer = 2.5 + Math.random() * 4.5;
    }
  }
  for (const k of race.karts) if (k.shield > 0) k.shield -= dt;
}

// Kart physics, drift, collisions and the five AI rivals: racing-line
// following, corner braking, overtaking avoidance and mild rubber-banding.
import { TOP_SPEED, BOOST_SPEED, KART_RADIUS, TRACK_HALF, LAPS, MAX_HEALTH, START_LIVES } from './config.js';
import { at, gridSlot, nearestIndex, lateralOf, onShortcut, SAMPLES } from './track.js';

export function makeKart(def, slot, isPlayer) {
  const g = gridSlot(slot);
  return {
    ...def, isPlayer, slot,
    x: g.x, y: g.y, angle: g.angle, vx: 0, vy: 0, speed: 0,
    index: ((SAMPLES - 14 - Math.floor(slot / 2) * 15) % SAMPLES + SAMPLES) % SAMPLES,
    lap: 1, progress: -slot * 0.001, crossedHalf: false, finished: false, finishTime: 0,
    item: null, shield: 0, boost: 0, spin: 0, drift: 0, driftDir: 0, driftCharge: 0,
    health: MAX_HEALTH, lives: START_LIVES, invuln: 0, damageCooldown: 0, dead: false,
    offTrack: false, lane: (slot % 2 === 0 ? -34 : 34), laneTimer: Math.random() * 3,
    itemTimer: 2 + Math.random() * 4, wobble: Math.random() * 10, place: slot + 1,
  };
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Damage: hits, walls and hard shunts drain health; at zero the kart
// loses a life and respawns on the racing line, or the race is over.
export function damageKart(k, amount, race, source) {
  if (k.invuln > 0 || k.finished || k.dead) return;
  k.health = Math.max(0, k.health - amount);
  race.onDamage(k, amount, source);
  if (k.health <= 0) {
    k.lives--;
    if (k.lives > 0) {
      k.health = MAX_HEALTH;
      k.invuln = 3; k.spin = 0; k.boost = 0; k.item = null;
      resetToTrack(k);
      race.onRespawn(k);
    } else {
      k.dead = true; k.speed = 0;
      race.onGameOver(k);
    }
  }
}

export function driveKart(k, ctrl, dt, race) {
  if (k.invuln > 0) k.invuln -= dt;
  if (k.damageCooldown > 0) k.damageCooldown -= dt;
  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += dt * 11;
    k.speed *= Math.pow(0.12, dt);
  } else {
    const boosting = k.boost > 0;
    if (boosting) k.boost -= dt;
    const top = (boosting ? BOOST_SPEED : TOP_SPEED * (k.isPlayer ? 1 : k.skill * race.rubber(k)))
      * (k.offTrack ? 0.45 : 1);
    if (ctrl.gas) k.speed += (boosting ? 520 : 330) * dt;
    else if (ctrl.brake) k.speed -= (k.speed > 20 ? 560 : 220) * dt;
    else k.speed -= k.speed * 0.55 * dt;                    // rolling drag
    k.speed -= Math.max(0, k.speed - top) * 2.4 * dt;      // soft top speed
    k.speed = Math.max(-120, Math.min(BOOST_SPEED, k.speed));

    // Drift: hold drift while steering at speed; charge, release to boost.
    const wantDrift = ctrl.drift && Math.abs(ctrl.steer) > 0.1 && k.speed > 190;
    if (wantDrift && k.drift === 0) { k.drift = 1; k.driftDir = Math.sign(ctrl.steer); k.driftCharge = 0; }
    if (k.drift) {
      if (!ctrl.drift || k.speed < 120) {
        if (k.driftCharge > 0.55) { k.boost = Math.max(k.boost, 0.55 + k.driftCharge * 0.45); race.onDriftBoost(k); }
        k.drift = 0; k.driftCharge = 0;
      } else {
        k.driftCharge = Math.min(1.6, k.driftCharge + dt);
        k.speed -= k.speed * 0.16 * dt;
      }
    }
    const steerRate = 2.35 * Math.min(1, Math.abs(k.speed) / 150 + 0.12) * (k.speed < 0 ? -1 : 1);
    const extra = k.drift ? k.driftDir * 0.85 : 0;
    k.angle += (ctrl.steer * steerRate + extra * Math.min(1, Math.abs(k.speed) / 260)) * dt;
  }
  // Velocity blends toward heading; drifting keeps the old slide alive.
  const grip = k.drift ? 3.2 : 9;
  const hx = Math.cos(k.angle) * k.speed, hy = Math.sin(k.angle) * k.speed;
  k.vx += (hx - k.vx) * Math.min(1, grip * dt);
  k.vy += (hy - k.vy) * Math.min(1, grip * dt);
  k.x += k.vx * dt; k.y += k.vy * dt;

  // Track position, lap counting and the soft outer wall.
  const near = nearestIndex(k.x, k.y, k.index);
  const prev = k.index;
  k.index = near.index;
  const lat = lateralOf(k.x, k.y, k.index);
  k.offTrack = Math.abs(lat) > TRACK_HALF && !onShortcut(k.x, k.y);
  if (Math.abs(lat) > TRACK_HALF + 130 && !onShortcut(k.x, k.y)) {
    const p = at(k.index), over = Math.abs(lat) - (TRACK_HALF + 130);
    k.x -= p.nx * Math.sign(lat) * over; k.y -= p.ny * Math.sign(lat) * over;
    if (Math.abs(k.speed) > 210 && k.damageCooldown <= 0) {
      k.damageCooldown = 1.1;
      damageKart(k, 14, race, 'wall');       // scraping the outer wall hurts
    }
    k.speed *= 0.72;
  }
  if (k.index > SAMPLES * 0.42 && k.index < SAMPLES * 0.62) k.crossedHalf = true;
  if (prev > SAMPLES - 60 && k.index < 60 && k.crossedHalf && !k.finished) {
    k.crossedHalf = false;
    if (k.lap >= LAPS) { k.finished = true; k.finishTime = race.time; race.onFinish(k); }
    else { k.lap++; race.onLap(k); }
  }
  if (prev < 60 && k.index > SAMPLES - 60 && k.lap > 1) k.lap--;  // reversed over the line
  k.progress = (k.lap - 1) * SAMPLES + k.index + (k.finished ? SAMPLES * 2 - k.finishTime : 0);
  k.lat = lat;
}

export function collideKarts(karts, race) {
  for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
    const a = karts[i], b = karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = KART_RADIUS * 2;
    if (d > 0.01 && d < min) {
      const push = (min - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
      const rel = (a.speed - b.speed);
      a.speed -= rel * 0.22; b.speed += rel * 0.22;
      if (Math.abs(rel) > 90) race.onBump(a, b);
      if (Math.abs(rel) > 190) {              // a hard shunt dents both karts
        if (a.damageCooldown <= 0) { a.damageCooldown = 1.1; damageKart(a, 10, race, 'shunt'); }
        if (b.damageCooldown <= 0) { b.damageCooldown = 1.1; damageKart(b, 10, race, 'shunt'); }
      }
    }
  }
}

// AI control: aim at a point up the racing line, brake for curvature,
// swing out to avoid the kart ahead, drift the fast corners.
export function aiControl(k, karts, dt, race) {
  k.laneTimer -= dt;
  const curveAhead = at(k.index + 34).curve + at(k.index + 58).curve;
  let lane = Math.sin(k.wobble + race.time * 0.14) * 30;
  // Avoidance: a slower kart close ahead in our lane means change lanes.
  for (const o of karts) {
    if (o === k) continue;
    const dx = o.x - k.x, dy = o.y - k.y;
    const fwd = dx * Math.cos(k.angle) + dy * Math.sin(k.angle);
    const side = -dx * Math.sin(k.angle) + dy * Math.cos(k.angle);
    if (fwd > 8 && fwd < 95 && Math.abs(side) < 34) lane = side > 0 ? -52 : 52;
  }
  if (k.laneTimer <= 0) { k.laneTimer = 2.5 + Math.random() * 3; k.laneGoal = lane; }
  k.lane += ((k.laneGoal ?? lane) - k.lane) * Math.min(1, dt * 1.6);

  const look = 26 + Math.abs(k.speed) * 0.075;
  const target = at(k.index + look);
  const tx = target.x + target.nx * k.lane, ty = target.y + target.ny * k.lane;
  const want = Math.atan2(ty - k.y, tx - k.x);
  const diff = wrapAngle(want - k.angle);
  const cornerSpeed = TOP_SPEED * Math.max(0.42, 1 - curveAhead * 0.85) * k.skill * race.rubber(k);
  return {
    gas: k.speed < cornerSpeed || Math.abs(diff) < 0.35,
    brake: k.speed > cornerSpeed + 55 && Math.abs(diff) > 0.22,
    steer: Math.max(-1, Math.min(1, diff * 2.6)),
    drift: Math.abs(diff) > 0.42 && k.speed > 260 && curveAhead > 0.5,
  };
}

export function resetToTrack(k) {
  const p = at(k.index);
  k.x = p.x; k.y = p.y; k.angle = Math.atan2(p.ty, p.tx);
  k.vx = 0; k.vy = 0; k.speed = Math.min(k.speed, 60); k.spin = 0; k.drift = 0;
}

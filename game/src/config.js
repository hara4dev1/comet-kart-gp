// Comet Kart GP — shared tuning: racers, skins, items and race rules.
export const LAPS = 3;
export const TRACK_HALF = 92;          // half the asphalt width, world units
export const KART_RADIUS = 17;
export const TOP_SPEED = 430;          // world units per second
export const BOOST_SPEED = 610;
export const MAX_HEALTH = 100;         // health points per life
export const START_LIVES = 3;          // hearts; lose them all and it is game over

export const RACERS = [
  { name: 'YOU',   color: '#e63b2e', dark: '#8f1d14', accent: '#ffd23f', skill: 1.0 },
  { name: 'PIP',   color: '#2e9be6', dark: '#14507c', accent: '#ffffff', skill: 0.965 },
  { name: 'MOSS',  color: '#3fbf5a', dark: '#1d6b30', accent: '#fff3b0', skill: 0.95 },
  { name: 'VIOLET',color: '#9b4de6', dark: '#55247f', accent: '#ffb3e2', skill: 0.94 },
  { name: 'SOL',   color: '#f5a623', dark: '#8a5a08', accent: '#333333', skill: 0.925 },
  { name: 'NOVA',  color: '#18c8b9', dark: '#0a6e64', accent: '#ffe45e', skill: 0.91 },
];

// The player's paint shop. Golden Comet is locked until a first finish.
export const SKINS = [
  { id: 'crimson', name: 'Crimson Comet', color: '#e63b2e', dark: '#8f1d14', accent: '#ffd23f', locked: false },
  { id: 'azure',   name: 'Azure Arrow',   color: '#2e7de6', dark: '#144a8a', accent: '#ffffff', locked: false },
  { id: 'mint',    name: 'Mint Rocket',   color: '#1fbf8f', dark: '#0d6e50', accent: '#fff3b0', locked: false },
  { id: 'gold',    name: 'Golden Comet',  color: '#f7c948', dark: '#9a7410', accent: '#7a2ea0', locked: true,
    unlockText: 'Finish a race to unlock' },
];

export const ITEMS = {
  turbo:  { label: 'TURBO',  icon: '»', color: '#ff8a1e', blurb: 'a burst of speed' },
  shield: { label: 'SHIELD', icon: '◉', color: '#39c2ff', blurb: 'blocks one hit' },
  peel:   { label: 'PEEL',   icon: '◠', color: '#ffd23f', blurb: 'dropped behind you' },
  rocket: { label: 'ROCKET', icon: '➤', color: '#ff4d6d', blurb: 'hunts the kart ahead' },
};

export const CONTROLS = [
  ['W / ↑', 'accelerate'],
  ['S / ↓', 'brake · reverse'],
  ['A D / ← →', 'steer'],
  ['SHIFT', 'hold in a corner to drift, release for boost'],
  ['SPACE / E / click', 'use item'],
  ['R', 'back on track'],
  ['P / ESC', 'pause'],
  ['M', 'mute'],
];

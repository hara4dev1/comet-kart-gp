# Comet Kart GP — notes

An original top-down kart racer built for the make.fun "best kart racer
game" bounty. Pure static files, no build step, no network requests:
open `game/index.html` in desktop Chrome (or serve `game/` with any
static server) and play offline. All art is drawn with canvas vector
shapes and all sound is synthesised with WebAudio — no external assets.

## What was built

- **Palm Loop**, a closed-loop circuit (Catmull-Rom spline ribbon) with
  red/white curbs, a checkered start line under a gantry banner, boost
  pads, a dirt shortcut across the hairpin, a lake, palms, pines, tents
  and a bouncing grandstand crowd.
- **Six karts on a grid**: you plus five AI rivals (Pip, Moss, Violet,
  Sol, Nova), each a distinct colour with a name tag. AI follows the
  racing line, brakes for curvature, changes lanes to avoid slower
  karts, drifts fast corners, uses items, and rubber-bands mildly.
- **Driving feel**: acceleration/brake/reverse, speed-sensitive
  steering, grip-blended sliding, hold-Shift drift with a charge meter
  and release boost, off-track grass slowdown, soft outer wall, and
  kart-to-kart collision shoves. A rocket start rewards holding W
  through the countdown.
- **Items** from `?` boxes in rows across the track (respawn in 6 s),
  catch-up weighted so trailers draw speed and leaders draw defence:
  Turbo boost, Shield (blocks one hit), Peel dropped behind you, and a
  homing Rocket that hunts the kart ahead. Hits spin you exactly once;
  a shield pops instead.
- **Race structure**: title/paint-shop menu, 3-2-1-GO countdown,
  3 laps, live standings, lap/time/best-lap, place, speedometer,
  item slot, minimap with all six karts, pause, reset-to-track, and a
  results podium with full classification after the finish.
- **Unlockable**: the Golden Comet kart skin is locked in the paint
  shop until you finish a race; the unlock and your chosen skin
  persist in localStorage.
- **Sound**: engine hum that tracks speed, countdown beeps, pickup,
  boost, drift-boost, spin, shield, rocket, lap and finish jingles.
  M mutes.

## Controls

- W / ↑ accelerate · S / ↓ brake and reverse · A D / ← → steer
- SHIFT hold in a corner to drift, release for boost
- SPACE / E / mouse click use item
- R back on track · P / ESC pause · M mute
- Menu: click a kart card (or ←/→), click START RACE (or Enter)

## Layout

- `game/index.html` + `game/src/` — the game, split by job:
  `config.js` tuning/skins/items, `track.js` circuit and scenery,
  `karts.js` physics and AI, `items.js` item boxes and payloads,
  `input.js` keyboard/mouse, `audio.js` synth sound, `render.js` all
  drawing and HUD, `main.js` race state machine and `?shot=` scenes.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to
  `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with
  the kit's `vendor/makefun-game.ts`, included unchanged.
- `screenshots/` — four real renders of the game (grid, item race,
  drift, podium), staged via `?shot=grid|race|drift|finish`.
- `LICENSE` — MIT.

## Unfinished / known limits

- One track and one cup format (3 laps); no split-screen or online play.
- Touch controls are not implemented; keyboard and mouse are the input.
- AI item use is timer-based rather than tactical.
- The shortcut is a single dirt cut; no alternate routes elsewhere.

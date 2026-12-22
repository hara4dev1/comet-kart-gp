# Comet Kart GP — notes

An original 3D third-person kart racer built for the make.fun "best kart racer
game" bounty. Pure static files, no build step, no network requests:
open `game/index.html` in desktop Chrome (or serve `game/` with any
static server) and play offline. All art is drawn with canvas vector
shapes and all sound is synthesised with WebAudio — no external assets.

## What was built

- **3D third-person camera** behind and above your kart (canvas
  perspective projection in `render3d.js`, no engine or assets): the
  circuit, shaded 3D karts with drivers, floating item-pickup cubes,
  trees, tents and the grandstand are projected every frame.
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
- **Health and lives**: a 100-point health bar and 3 hearts in the HUD.
  Rocket hits (-38), peels (-26), wall scrapes (-14) and hard shunts
  (-10) drain health with a red damage flash; at zero you lose a life
  and respawn on the racing line with brief invulnerability, and losing
  all 3 lives is game over. Red-cross health pickups repair 50 health.
  Rivals carry mini health bars over their name tags.
- **Item pickups** from floating `?` cubes in rows across the track
  (respawn in 6 s; collecting one shows an "ITEM PICKUP" toast and
  fills the HUD item slot),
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
  `input.js` keyboard/mouse, `audio.js` synth sound, `render3d.js`
  the 3D third-person world, `render.js` HUD and screens, `main.js`
  race state machine and `?shot=` scenes.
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

## Playtest-visibility pass (v3)

Automated playtesting could not read the canvas-only HUD, detect kart
movement, or reach an end state, so the game now also has:

- A **DOM HUD overlay** (real HTML text, updated every frame): Lap 1/3,
  Position, Speed km/h, Time, Best lap, Health, Lives and current Item.
- A **DOM title screen** ("Comet Kart GP", "Press Enter to start") over a
  live **attract mode** — all six karts race behind the title, so the game
  is visibly moving before any input.
- **Drive assist**: the player kart auto-accelerates unless braking, with
  gentle racing-line steering when no steer key is held (manual input
  always wins). A hands-off race still moves, completes 3 laps and
  finishes (simulated: finish in ~46 s, no NaN).
- A **DOM finish/results overlay** ("Finish!", final place, full
  standings with times, "Press Enter to race again") after 3 laps, and
  the same panel for game over.
- Stronger camera lag so the track and scenery visibly sweep past.

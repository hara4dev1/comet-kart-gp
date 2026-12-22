# Comet Kart GP

An original kart racer for the browser: three laps of Palm Loop against
five AI rivals, drift-boost corners, item boxes with catch-up-weighted
Turbo / Shield / Peel / Rocket, a dirt shortcut, and a Golden Comet
kart to unlock by finishing a race.

![Starting grid](screenshots/1-grid.jpg)

## Play

```sh
node serve.ts
# then open http://localhost:8080 in Chrome
```

Static files only, no build step, no network requests while playing.
Any static server pointed at `game/` works too.

- **W / ↑** accelerate · **S / ↓** brake/reverse · **A D / ← →** steer
- **SHIFT** hold in a corner to drift, release for boost
- **SPACE / E / click** use item · **R** back on track
- **P / ESC** pause · **M** mute

## Hand-in

`node main.ts` copies `game/` and `screenshots/` to `/output`
(`MAKEFUN_OUTPUT_DIR` locally) and writes `dossier.json` with the
vendored `vendor/makefun-game.ts`, included unchanged from the kit.
See `notes.md` for the full breakdown. MIT licensed.

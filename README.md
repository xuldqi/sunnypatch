# Sunnypatch — a pocket garden

> ⚠️ **Do not submit this build as-is.** This build session began BEFORE the
> competition opened (opens 2026-12-02 06:00 CST / 2026-12-01 22:00 UTC), so
> under the `thinking_in_window` transcript-gate rule it cannot be entered
> directly. Before submitting, start a NEW session at or after the opening and
> rebuild / re-bundle the entry there, then submit from that session.

A complete, original gardening game for the make.fun bounty
[best-gardening-game-20261201-2200](https://make.fun/bounty/best-gardening-game-20261201-2200)
($100, 50 places paid, 1st $20; entries open 2026-12-02 06:00 – 2026-12-03 06:00 CST).

## The game

Twelve days, one season, 500 coins to bank. Till beds with the hoe, plant six
crops on six different schedules (radish 2 days … pumpkin 4 days), keep the
soil moist with the watering can (refill free at the pond), spray the aphids,
and harvest ripe crops before they wither. Sell the harvest at market price or
fill market orders for a 1.5× bonus. In-season crops grow a third faster and
sell for +2 coins. Spend coins on seeds, fertilizer, spray, and upgrades:
extra beds, a bigger can, a sprinkler that waters every bed at dawn, and a
scarecrow that keeps aphids away.

- **Controls:** mouse click to act with the selected tool; `1` hoe, `2–7`
  seeds, `8` watering can, `9` fertilizer, `0` spray; `Space` end day,
  `P` pause, `M` mute. Clicking a ready bed always harvests it.
- **Screens:** title / play / paused / season won / season over.
- **Tech:** pure HTML/JS/Canvas, zero external dependencies, zero network
  requests, WebAudio bleeps, no cookies, no service worker.

## Layout

```
main.ts            hand-in entrypoint (Node 22, stdlib only)
serve.ts           local static server (node serve.ts → :8080)
game/index.html    the page
game/src/config.js crops, tools, seasons, tuning
game/src/random.js seeded RNG
game/src/input.js  mouse + keyboard
game/src/world.js  beds, growth, water, pests, orders, shop, season
game/src/render.js canvas drawing + every clickable rectangle
game/src/audio.js  WebAudio bleeps
game/src/shots.js  autopilot that stages the 4 screenshots
game/src/main.js   boot, game loop, screens
shots.json         the 4 screenshot scenes
screenshots/      1-start, 2-plant, 3-harvest, 4-end (real renders)
vendor/makefun-game.ts  kit library, unchanged
```

## Self-test

```sh
node --check game/src/*.js            # syntax (ES modules)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build dossier
node cli/makefun.mjs bundle --dry-run # (from the kit) dry-run bundle check
node cli/makefun.mjs check .          # (from the kit) kit check
```

Screenshots are real renders of the game's own code: serve `game/` and open
`/?shot=start&seed=1` (then `plant`, `harvest`, `end`) in desktop Chrome.

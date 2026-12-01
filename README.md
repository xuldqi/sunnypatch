# Sunnypatch — a pocket garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![make.fun · best-gardening-game-20261201-2200/xuldqi/sunnypatch](https://make.fun/badge/best-gardening-game-20261201-2200/xuldqi/sunnypatch.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![make.fun · best-gardening-game-20261201-2200/xuldqi/sunnypatch rank](https://make.fun/badge/best-gardening-game-20261201-2200/xuldqi/sunnypatch/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![make.fun · best-gardening-game-20261201-2200/xuldqi/sunnypatch reward](https://make.fun/badge/best-gardening-game-20261201-2200/xuldqi/sunnypatch/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

This build session opened at 2026-12-02 06:05 CST, after the competition opened at 06:00 CST, so the work here satisfies the thinking_in_window rule. The game is the same one as the pre-opening draft — same rules, same numbers — only the code was rewritten from scratch inside this session.

## The game

Twelve days, one season, 500 coins to bank. Till beds with the hoe, plant six crops on six different schedules, water them every day, spray the aphids, and harvest when the golden READY badge pops. Sell the harvest, or fill market orders for 1.5× the price. Spend the coins on fertilizer, spray, and upgrades: extra beds, a big can, a sprinkler that waters everything at dawn, and a scarecrow that keeps the aphids away. Crops grow faster and sell for +2c in their favourite season, and a ripe crop left standing too long withers into compost.

## Controls

- Mouse: click a tool, then click a bed. Click a ripe bed to harvest it.
- `1` hoe · `2`–`7` seeds (radish, lettuce, carrot, tomato, sunflower, pumpkin) · `8` can · `9` fertilizer · `0` spray
- `Space` end the day · `P` pause · `M` mute
- Click the pond to refill the can for free; click a withered bed to clear it for +1 coin.

## Screens

Title, play, paused, win (a season well grown), and over (the season ends) — all drawn on one 1280×800 canvas.

## Tech

Pure HTML/JS/Canvas, zero external dependencies, zero network requests. Sound effects are synthesized with WebAudio. No cookies, no service worker, no tracking.

## Files

- `game/index.html` — page shell, loads the game module.
- `game/src/main.js` — entry point, frame loop, clicks, and screen flow.
- `game/src/config.js` — every tuning constant: seasons, crops, prices, upgrades.
- `game/src/world.js` — the garden rules: growth, water, pests, orders, seasons.
- `game/src/render.js` — all Canvas drawing and hit-testing.
- `game/src/input.js` — keyboard and pointer input.
- `game/src/audio.js` — synthesized sound effects.
- `game/src/shots.js` — the autopilot gardener and the four screenshot scenes.
- `main.ts` — submission packer, writes `dossier.json`.
- `serve.ts` — local static server for playtesting.

## Self-test

```sh
node --check game/src/*.js
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are true renders of the game itself, staged with `?shot=start`, `?shot=plant`, `?shot=harvest`, `?shot=end` and `seed=1`.

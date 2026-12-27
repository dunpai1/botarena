# BotArena

[![make.fun](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/dunpai1/botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/dunpai1/botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

BotArena is an original, fully offline browser app for deterministic sealed-bid delivery duels. It is static and has no build step.

## Open the app

Open `game/index.html` directly in desktop Chrome, Firefox, or another modern browser. The app loads only the local `engine.js` and `app.js` files. No server, package install, account, network request, or CDN is needed.

## Rules

A duel has 30 orders. Each order needs 1–5 capacity units and has a ceiling from 8–28 points. Both bots begin each seat leg with 24 capacity units. A bid must be an integer above cost (3 points per unit), at or below the ceiling, and affordable. The lowest valid bid wins. Equal valid bids go to seat 1. The order stream is played twice with seats swapped.

## Built-in bots

`Sprint`, `Marge`, `Taktik v1`, `Taktik v2`, and `Zufall-fix` are deterministic and intentionally use different strategies. `Zufall-fix` derives its choice from the seed and visible state, so it is reproducible.

## Add a bot

1. Add a function to `game/engine.js` that accepts the visible state and returns an integer or `null`.
2. Add the name and function to `BOT_NAMES` and `botFunctions`.
3. Add a short description in `game/app.js`.
4. Run the tests and open the app to exercise Arena, Replay, Leaderboard, and Version comparison.

The state includes `order.units`, `order.ceiling`, `capacity`, `opponentCapacity`, `ordersLeft`, `score`, `opponentScore`, `seed`, and `orderIndex`.

## Tests and generator

With Node 22:

```sh
node --test tests/engine.test.mjs
node main.ts /tmp/botarena-output
```

`main.ts` copies the static game and the PNG screenshots and writes `dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`, unchanged) to the selected output directory. Screenshots are real Chromium renders of `game/index.html`.

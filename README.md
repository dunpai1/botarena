[![make.fun](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/dunpai1/botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/dunpai1/botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

# BotArena

Open `game/index.html` directly in a modern browser. Everything runs locally without a build or server. Pick two bots, enter a seed and start the duel. Pause or drag the slider to inspect any award. Replay shares the current duel and position. Developer lets you download the complete log or paste an unchanged export to reload it. Import reruns the simulation and checks the full log, including field order. The short hash identifies a replay and can have collisions.

## Scoring

A seed generates 30 orders with loads of 1–5 units and ceilings of 8–28 points. Each bot begins each leg with 24 units. Both bid privately on the same order. A bot can pass or offer an integer above the cost of 3 points per unit and at most the ceiling. It must have room for the entire load.

The lowest valid bid wins, with seat 1 taking ties. Only the winner spends capacity and earns the bid minus cost. Two invalid bids or passes leave the order unclaimed. A starts in seat 1. B takes priority for the second leg, which repeats the same orders. Higher combined profit wins, with equal totals drawing.

The leaderboard plays one two-leg match per pair on the current seed. Wins earn 3 points, draws 1 and losses 0. Version comparison runs both Taktik versions against Sprint, Marge and Zufall-fix on Atlas, Metro and Harbor. Delta is v2 profit minus v1 profit.

## Add a bot

Add a named function property to the `bots` object in `game/engine.js`. For example, this bot accepts only the full ceiling.

```js
Ceiling: ({order, capacity}) =>
  capacity >= order.units && order.ceiling > cost(order) ? order.ceiling : null,
```

The function receives one snapshot containing `order` (id, units, ceiling), `capacity`, `opponentCapacity`, `ordersLeft` after this order in the leg, cumulative `score` and `opponentScore`, `seed`, zero-based `orderIndex` within the leg and `botName`. Return a valid integer or null. Use only the snapshot for decisions so a replay stays reproducible. The selectors and league discover new entries automatically. Update the Developer description in `game/app.js` and add strategy tests.

## Checks

Run `node --test tests/` and `python tests/offline_verify.py` from this directory. See [test notes](tests/README.md) for coverage.

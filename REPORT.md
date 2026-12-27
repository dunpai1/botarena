# BotArena delivery report

## What was built

BotArena is a dependency-free static browser app for deterministic sealed-bid delivery duels. It implements 30 orders, 24 starting capacity units per seat, a cost of 3 points per unit, validity checks, lowest-valid-bid wins, fixed seat priority on ties, two seat-swapped legs, score totals, replay records, and short duel-log hashes.

The app includes five deterministic built-in bots: Sprint, Marge, Taktik v1, Taktik v2, and Zufall-fix.

## Screens

- Arena / live duel with bot and seed selectors, play, pause, step forward, step back, running bids, capacity, scores, seed, and hash.
- Replay with seed loading, order stepping, validity reasons, winner explanation, capacity after the order, and hash.
- Leaderboard with every bot pair in both seat orders, wins, draws, losses, league points, and average score.
- Version comparison for Taktik v1 and v2 against Sprint, Marge, and Zufall-fix on fixed seeds, including score deltas and changed orders.
- Developer page with the bot interface, bot descriptions, full JSON export/download, and JSON import.

## Files

- `game/index.html` — direct-open static app shell and styling.
- `game/app.js` — screen state, controls, rendering, replay, export/import.
- `game/engine.js` — deterministic rules engine and bot implementations.
- `main.ts` — Node 22 generator for an output directory, screenshots, and dossier.
- `tests/engine.test.mjs` — five Node built-in test-runner tests.
- `tests/offline_verify.py` — dependency-free fallback verification used in this environment.
- `screenshots/` — four PNG renders (1280x800) of the real app in headless Chromium.
- `dossier.json` — machine-readable entry summary.
- `README.md`, `LICENSE`, `vendor/makefun-game.ts` — make.fun game library copied byte-for-byte from the kit starter; `vendor/README.md`, `game/vendor/README.md` — vendor inventory.
- `AI_TRANSCRIPTS.md`, `REPOSITORY_ELIGIBILITY.md` — final review supplement records.

## Verification

```sh
node --test tests/engine.test.mjs   # 5 tests, all pass
python3 tests/offline_verify.py     # 18 checks passed
node main.ts /tmp/botarena-output   # copies game/ + screenshots/, writes dossier.json
```

`main.ts` (Node 22 standard library only) writes `dossier.json` with `buildDossier`
from the vendored `vendor/makefun-game.ts` (unchanged). Two runs produce
byte-identical dossier output (verified with `cmp`), each run well under 10 seconds.

## Screenshots

Real headless-Chromium renders of `game/index.html` at 1280x800, palette-optimized
PNG, each under 256 KiB. Seed and duel-log hash are set in large type on the first two.

- `screenshots/1-live-duel.png` — Arena at order 17, seed and log hash readable.
- `screenshots/2-replay.png` — Replay rule trace at order 17, seed and hash readable.
- `screenshots/3-leaderboard.png` — round-robin standings.
- `screenshots/4-version-comparison.png` — Taktik v1/v2 deltas and changed orders.

## Final review supplement

- `vendor/makefun-game.ts` is the kit starter library, byte-for-byte; no other
  third-party runtime package or remote asset is used.
- `AI_TRANSCRIPTS.md` records the autonomous build steps.
- `REPOSITORY_ELIGIBILITY.md` records that the source is original and MIT-licensed.
- `.makefun/owner.json` names the entrant wallet (public address only).

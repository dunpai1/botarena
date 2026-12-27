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
- `screenshots/` — four deterministic SVG evidence files.
- `dossier.json` — machine-readable entry summary.
- `README.md`, `LICENSE`, `vendor/README.md`, `game/vendor/README.md` — usage, MIT license, and vendor inventory.
- `AI_TRANSCRIPTS.md`, `REPOSITORY_ELIGIBILITY.md` — final review supplement records.

## Verification

The intended Node 22 command is

```sh
node --test tests/engine.test.mjs
```

This environment does not provide Node.js, npm, Chromium, Playwright, or another headless browser. I ran the equivalent local command instead

```sh
python3 tests/offline_verify.py
```

Result: **18 checks passed**. The checks cover order shape, bid validity, two-leg seat swapping, deterministic repeatability, seed variation, leaderboard points and match counts, required screens, local script references, network-reference absence, JSON dossier validity, and SVG parsing.

A local HTTP server check was attempted but the sandbox denied socket creation. Direct file inspection confirms `game/index.html` references only sibling local scripts, and a grep over `game/` found no HTTP URLs, fetch, XHR, or WebSocket usage. The app is designed to open directly from its files.

## Screenshots

- `screenshots/01-live-duel.svg` — live duel evidence with seed and short hash.
- `screenshots/02-replay-order-17.svg` — replay rule trace with seed and short hash.
- `screenshots/03-leaderboard.svg` — round-robin standings.
- `screenshots/04-version-comparison.svg` — Taktik version deltas and changed orders.

The build environment had no browser, so these are the documented deterministic SVG fallback requested by the review supplement. They are valid, inspectable SVG files generated from the same evidence format used by `main.ts`.

## Final review supplement

- Vendor files exist at `vendor/README.md` and `game/vendor/README.md`. No third-party runtime package or remote asset is used.
- `AI_TRANSCRIPTS.md` records the autonomous build steps, environment limitation, and non-submission status.
- `REPOSITORY_ELIGIBILITY.md` records that the source is original, local, MIT-licensed, and not registered or submitted to an external service.
- SVG screenshot fallback is present in all four required screenshot slots and called out in `dossier.json`.
- No signup, bounty submission, payment, or external upload was attempted.

## Known limitations

The Node test runner and browser smoke test could not execute here because those binaries are not installed, and sandbox socket policy blocked a local HTTP server. The shipped Node 22 tests and `main.ts` remain ready to run in an environment with Node 22. The SVG evidence stands in for browser PNG screenshots until a browser is available.

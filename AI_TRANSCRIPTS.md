# AI transcripts / build record

Compact record of the autonomous build session. Full session transcripts are
bundled separately for the make.fun transcript gate.

- Implemented `game/engine.js`: seeded orders, five deterministic bots, bid
  validation, two seat legs, replay records, leaderboard math, version
  comparison, short log hashes.
- Implemented `game/index.html` and `game/app.js`: Arena, Replay, Leaderboard,
  Version comparison, Developer screens.
- `main.ts` copies `game/` and `screenshots/` and writes `dossier.json` with
  `buildDossier` from the vendored `vendor/makefun-game.ts` (unchanged).
- Screenshots are real headless-Chromium PNG renders of `game/index.html`.
- Verification: Node tests 5/5, offline harness 18 checks, two `main.ts` runs
  byte-identical dossier.

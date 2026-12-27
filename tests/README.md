# Checking BotArena

Run from the project root with Node 22 and Python 3.

    node --test tests/
    python tests/offline_verify.py

Node exercises the shipped engine. Python independently models the rules
and checks the static files. Source checkouts may omit the screenshot set.
When present, all four PNGs must pass the image checks.

With the original screenshots present, run `node main.ts` with two different
empty output paths. Compare relative paths and file contents including
dossier.json, ignoring timestamps.

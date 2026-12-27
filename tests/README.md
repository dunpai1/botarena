# Offline checks

From the project root, use Node 22 and Python 3 with no installed packages.

```sh
node --test tests/
python tests/offline_verify.py
```

Node checks order generation, bid boundaries, seat priority, deterministic logs, scoring, league arithmetic and version changes. Python checks a separate rules model, local script references, network references, the dossier call and PNG signatures when screenshots exist. With Node on PATH it also verifies five complete duels against the model.

For a browser check, open `game/index.html`, start Sprint against Sprint and pause. Step between records 30 and 31 to check the seat swap. Download the current log under Developer, paste its contents back and import. Verify the same hash and a draw at record 60. Change a score in the JSON and confirm import rejects it.

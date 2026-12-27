from pathlib import Path
import re
import json
import shutil
import subprocess

root = Path(__file__).resolve().parents[1]


def read(name):
    return (root / name).read_text(encoding='utf-8')


def award(order, bids, capacity, first):
    units, ceiling = order
    eligible = [j for j in (first, 1-first)
                if type(bids[j]) is int and 3*units < bids[j] <= ceiling
                and capacity[j] >= units]
    return min(eligible, key=bids.__getitem__, default=None)


assert award((2, 9), [7, 7], [2, 2], 1) == 1
assert award((2, 9), [6, 10], [2, 2], 0) is None
assert award((2, 9), [7, 9], [1, 2], 0) == 1
assert award((2, 9), [None, 7.5], [2, 2], 0) is None
if shutil.which('node'):
    code = """const e=require('./game/engine.js');
    console.log(JSON.stringify(e.getBotNames().map(n=>e.runDuel(n,'Taktik v2'))))"""
    for duel in json.loads(subprocess.check_output(['node', '-e', code], cwd=root)):
        scores = [0, 0]
        assert len(duel['records']) == 60
        for i, r in enumerate(duel['records']):
            if i % 30 == 0:
                capacity = [24, 24]
            o = r['order']
            assert o == duel['records'][i % 30]['order']
            w = award((o['units'], o['ceiling']), r['bids'], capacity, i // 30)
            assert w == r['winner']
            if w is not None:
                capacity[w] -= o['units']
                scores[w] += r['bids'][w] - 3 * o['units']
            assert scores == r['scores'] and capacity == r['capacity']
        assert scores == duel['scores']
else:
    print('Node unavailable, skipped engine cross-check')

html = read('game/index.html')
assert re.findall(r'src="([^"]+)"', html) == ['./engine.js', './app.js']
for name in ['index.html', 'engine.js', 'app.js']:
    source = read('game/' + name)
    assert source and not re.search(r'https?://|wss?://|fetch\s*\(|XMLHttpRequest|WebSocket|@import', source, re.I)
assert 'buildDossier(output, caps)' in read('main.ts')
for path in (root / 'screenshots').glob('*'):
    if path.is_file():
        assert path.read_bytes().startswith(b'\x89PNG\r\n\x1a\n'), path
print('Offline checks passed')

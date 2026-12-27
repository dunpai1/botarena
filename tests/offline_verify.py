"""Independent rules model and source checks. Run from any directory."""
from itertools import combinations
from pathlib import Path
import re
import unittest


ROOT = Path(__file__).resolve().parents[1]
BOTS = ("Sprint", "Marge", "Taktik v1", "Taktik v2", "Zufall-fix")
MASK = 0xFFFFFFFF
START = 24
COST = 3


def seed_number(seed):
    # JavaScript charCodeAt iterates UTF-16 units, including surrogate pairs.
    data = seed.encode("utf-16-le")
    value = 2166136261
    for offset in range(0, len(data), 2):
        unit = int.from_bytes(data[offset:offset + 2], "little")
        value = ((value ^ unit) * 16777619) & MASK
    return value or 0x9E3779B9


def draws(seed):
    state = seed_number(seed)
    while True:
        state ^= (state << 13) & MASK
        state ^= state >> 17
        state ^= (state << 5) & MASK
        yield state / (MASK + 1)


def orders(seed):
    stream = draws(seed)
    return [(1 + int(next(stream) * 5), 8 + int(next(stream) * 21))
            for _ in range(30)]


def valid(price, units, ceiling, capacity):
    return (type(price) is int and units * COST < price <= ceiling
            and capacity >= units)


def offer(bot, order, capacity, other, number, seed):
    units, ceiling = order
    cost = units * COST
    room = ceiling - cost
    if capacity < units or room <= 0:
        return None
    left = 31 - number
    if bot == "Sprint":
        margin = 1
    elif bot == "Marge":
        margin = int(room * 0.62)
    elif bot == "Taktik v1":
        pressure = 0 if left <= 8 else (2 if capacity <= 8 else 1)
        margin = pressure + int(room * 0.34)
    elif bot == "Taktik v2":
        reserve = (left - 1) * 0.55
        margin = int(room * 0.23) + (3 if capacity - reserve < units else 0)
    elif bot == "Zufall-fix":
        salt = seed_number(f"{seed}|{bot}|{number}|{capacity}|{other}")
        margin = salt % (room + 1)
    else:
        raise ValueError(bot)
    return cost + max(1, min(room, margin))


def duel(first, second, seed):
    stream = orders(seed)
    totals = {first: 0, second: 0}
    trace = []
    for seats in ((first, second), (second, first)):
        capacity = [START, START]
        for number, order in enumerate(stream, 1):
            bids = [offer(bot, order, capacity[i], capacity[1 - i], number, seed)
                    for i, bot in enumerate(seats)]
            # Tuple ordering gives the first seat priority at equal prices.
            offers = [(price, i) for i, price in enumerate(bids)
                      if valid(price, *order, capacity[i])]
            winner = None
            if offers:
                price, winner = min(offers)
                capacity[winner] -= order[0]
                totals[seats[winner]] += price - COST * order[0]
            trace.append((order, winner, tuple(capacity), tuple(totals.values())))
    return totals, trace


class Rules(unittest.TestCase):
    def test_order_stream(self):
        stream = orders("SHAPE")
        self.assertEqual(len(stream), 30)
        self.assertEqual(stream, orders("SHAPE"))
        self.assertNotEqual(stream, orders("DIFFERENT"))
        for units, ceiling in stream:
            self.assertTrue(1 <= units <= 5 and 8 <= ceiling <= 28)

    def test_bid_boundaries(self):
        for price in (None, 9, 10.5, 16):
            self.assertFalse(valid(price, 3, 15, 3))
        self.assertTrue(valid(10, 3, 15, 3))
        self.assertTrue(valid(15, 3, 15, 3))
        self.assertFalse(valid(10, 3, 15, 2))

    def test_replay(self):
        args = ("Taktik v2", "Zufall-fix", "REPEATABLE")
        totals, trace = duel(*args)
        self.assertEqual(totals, {"Taktik v2": 106, "Zufall-fix": 72})
        self.assertEqual((totals, trace), duel(*args))
        self.assertEqual(len(trace), 60)
        self.assertEqual([r[0] for r in trace[:30]], [r[0] for r in trace[30:]])
        for _, _, capacity, _ in trace:
            self.assertTrue(all(0 <= value <= START for value in capacity))

    def test_league(self):
        results = {bot: [] for bot in BOTS}
        # The two starting seats for a pair get consecutive seed suffixes.
        schedule = [seats for a, b in combinations(BOTS, 2)
                    for seats in ((a, b), (b, a))]
        self.assertEqual(len(schedule), 20)
        for number, (a, b) in enumerate(schedule, 1):
            scores, _ = duel(a, b, f"TEST-LEAGUE-{number}")
            for player, opponent in ((a, b), (b, a)):
                difference = scores[player] - scores[opponent]
                results[player].append(3 if difference > 0 else 1 if difference == 0 else 0)
        self.assertEqual([sum(results[bot]) for bot in BOTS], [0, 18, 15, 18, 9])
        for points in results.values():
            self.assertEqual(len(points), 8)
            self.assertEqual(sum(points), points.count(3) * 3 + points.count(1))


class Assets(unittest.TestCase):
    def test_local_scripts_and_controls(self):
        game = ROOT / "game"
        html, app, engine = [(game / name).read_text(encoding="utf-8")
                             for name in ("index.html", "app.js", "engine.js")]
        self.assertEqual(re.findall(r'<script src="([^"]+)"', html), ["./engine.js", "./app.js"])
        self.assertNotRegex(html + app + engine, r"https?://|//cdn|fetch\s*\(")
        for label in ("Arena / live duel", "Replay", "Leaderboard", "Version comparison",
                      "Developer", "Export current JSON", "Import JSON"):
            self.assertIn(label, html + app)
        ids = re.findall(r'\bid="([^"]+)"', html)
        self.assertEqual(len(ids), len(set(ids)))
        for control in re.findall(r"onClick\('([^']+)'", app):
            self.assertIn(control, ids)
        for view in re.findall(r'data-view="([^"]+)"', html):
            self.assertIn("view-" + view, ids)

    def test_packager(self):
        self.assertIn("buildDossier(output, caps)", (ROOT / "main.ts").read_text(encoding="utf-8"))
        self.assertTrue((ROOT / "vendor/makefun-game.ts").is_file())

    def test_screenshots(self):
        images = sorted((ROOT / "screenshots").glob("*.png"))
        if not images:
            self.skipTest("source checkout omits screenshot PNGs")
        self.assertEqual(len(images), 4)
        for image in images:
            with self.subTest(image=image.name):
                data = image.read_bytes()
                self.assertEqual(data[:8], b"\x89PNG\r\n\x1a\n")
                self.assertLessEqual(len(data), 262144)


if __name__ == "__main__":
    unittest.main(verbosity=2)

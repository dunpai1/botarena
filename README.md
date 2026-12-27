# BotArena

Open **[game/index.html](game/index.html)** directly in a modern browser.
Keep `engine.js` and `app.js` beside it. Everything runs locally, with no
server, build step, package installation or network access.

## Reproduce a duel

1. In **Arena**, choose Taktik v2 as A and Zufall-fix as B. Enter
   `REPEATABLE` and select **Start duel**. The full result is 106–72 with
   log hash `664D6A77`. Play, pause or step through the bids.
2. In **Replay**, load the same bots and seed to inspect each decision.
   Arena keeps A on the left throughout. Replay shows physical seats, so A
   moves to seat 2 in the second leg.
3. In **Developer**, select **Export current JSON** to copy the Arena log
   into the text area and request a download. Paste a saved log there,
   select **Import JSON**, then return to Arena. Import displays the saved
   records and hash without rerunning the bots or verifying the hash.

**Leaderboard** plays two seeded duels per pair, alternating the starting
seat. The five built-ins play eight matches each. Wins earn three points
and draws earn one. Ties in points go to higher average score, then name.
**Version comparison** runs Taktik v1 and v2 against the same opponents
and seeds. It reports score changes and orders where the winning name or
seat differs.

## Rules

Each seed generates 30 orders of 1–5 units with price ceilings of 8–28.
Both bots start each leg with 24 units of capacity and zero points. They
bid independently using the balances from before the order.

A bid must be an integer above the cost of 3 points per unit and at or
below the ceiling. The bot must have enough capacity for the entire order.
The lowest valid bid wins, with seat 1 taking ties. Only the winner spends
capacity and earns the bid minus cost. If neither bid qualifies, both
balances stay unchanged.

The second leg repeats the same orders with seats swapped and balances
reset. Both legs count toward the final score. A version 1 log contains
the orders, 60 records, both leg summaries, totals, outcome and a hash of
the serialized log before the hash field is added. Field order matters.

## Bot interface

A bot is a synchronous function of one read-only state object. Return an
integer price or `null` to pass. Use only the supplied state so replay is
independent of wall time, prior matches and unseeded randomness.

| State | Meaning |
| --- | --- |
| `order` | One-based `id`, required `units` and price `ceiling` |
| `orderIndex`, `ordersLeft` | Zero-based position and remaining orders including this one |
| `legIndex`, `seed` | Leg 1 or 2 and the duel seed string |
| `botName`, `opponentName` | Registered names |
| `capacity`, `opponentCapacity` | Remaining units before this order |
| `score`, `opponentScore` | Current leg scores before this order |

## Add a bot

In `game/engine.js`, define a function before the `bots` map. This example
requires at least two points of profit.

```js
function twoPoints({ order, capacity }) {
  const price = costFor(order) + 2;
  if (capacity < order.units || price > order.ceiling) return null;
  return price;
}
```

Append `['Two Points', twoPoints],` to the map using a unique name.
Add a matching `'Two Points'` entry to `descriptions` in `game/app.js`.
Reload the page. The selectors, Developer cards and league use the map
automatically. The Taktik comparison has its own fixed schedule.
Test an order with exactly two points of margin and another with only one.

## Checks and packaging

From the project root with Node 22.23 and Python 3, run

```sh
node --test tests/
python tests/offline_verify.py
```

The Python verifier checks an independent model of the five original bots
and the local assets. It reports an explicit skip when the source checkout
omits the four screenshot PNGs. See [tests/README.md](tests/README.md).

Packaging requires the original images in `screenshots/`. Run
`node main.ts ./botarena-output` with a fresh destination. The program
copies the static files and images, then calls the bundled
`vendor/makefun-game.ts` library to write `dossier.json`. Without a path
argument it uses `MAKEFUN_OUTPUT_DIR`, falling back to `/output`.
An empty screenshot set causes the library to refuse the dossier.

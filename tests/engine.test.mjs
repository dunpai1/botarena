import test from 'node:test';
import assert from 'node:assert/strict';
import engine from '../game/engine.js';

test('seeds reproduce all 30 orders within the delivery limits', () => {
  const orders = engine.generateOrders('SHAPE');
  assert.deepEqual(orders, engine.generateOrders('SHAPE'));
  assert.equal(orders.length, 30);
  orders.forEach(({ id, units, ceiling }, index) => {
    assert.equal(id, index + 1);
    assert.ok(Number.isInteger(units) && units >= 1 && units <= 5);
    assert.ok(Number.isInteger(ceiling) && ceiling >= 8 && ceiling <= 28);
  });
});

test('validation explains passes, invalid bids and both profitable boundaries', () => {
  const order = { units: 3, ceiling: 15 };
  for (const [bid, capacity, reason] of [
    [null, 3, 'pass'], [undefined, 3, 'pass'], [10.5, 3, 'not an integer'],
    [10, 2, 'capacity too low'], [9, 3, 'at or below cost (9)'],
    [10, 3, 'valid'], [15, 3, 'valid'], [16, 3, 'above ceiling'],
  ]) {
    assert.deepEqual(engine.validateBid(bid, order, capacity), {
      valid: reason === 'valid', reason, cost: 9,
    });
  }
});

test('version 1 replay matches the original serialized log fingerprint', () => {
  const duel = seed => engine.runDuel('Taktik v2', 'Zufall-fix', seed);
  const log = duel('REPEATABLE');
  assert.deepEqual(log, duel('REPEATABLE'));
  assert.deepEqual(engine.summarize(log), {
    botA: 'Taktik v2', botB: 'Zufall-fix', scoreA: 106, scoreB: 72,
    outcome: 'A wins', hash: '664D6A77', records: 60,
  });
  assert.notEqual(log.hash, duel('DIFFERENT').hash);
  assert.deepEqual(duel(''), duel('BOTARENA-001'));
});

test('seat swap reuses orders, resets balances and charges only the winner', () => {
  const log = engine.runDuel('Sprint', 'Marge', 'SEAT-SWAP');
  assert.equal(log.records.length, 60);
  assert.deepEqual(log.records, log.legs.flatMap(leg => leg.records));
  const totals = { Sprint: 0, Marge: 0 };
  for (const [index, leg] of log.legs.entries()) {
    const capacity = [24, 24];
    const scores = [0, 0];
    const seats = index === 0 ? ['Sprint', 'Marge'] : ['Marge', 'Sprint'];
    assert.deepEqual(leg.records.map(record => record.order), log.orders);
    for (const record of leg.records) {
      assert.equal(record.leg, index + 1);
      assert.deepEqual([record.seat1, record.seat2], seats);
      const { valid1, valid2, bid1, bid2, order } = record;
      const best = Math.min(valid1 ? bid1 : Infinity, valid2 ? bid2 : Infinity);
      const seat = best === Infinity ? null : valid1 && bid1 === best ? 1 : 2;
      assert.equal(record.winnerSeat, seat);
      assert.equal(record.winner, seat ? seats[seat - 1] : null);
      assert.equal(record.earned, seat ? best - order.units * 3 : 0);
      if (seat) {
        capacity[seat - 1] -= order.units;
        scores[seat - 1] += record.earned;
        totals[record.winner] += record.earned;
      }
      assert.ok(capacity.every(value => value >= 0 && value <= 24));
      assert.deepEqual([record.capacity1After, record.capacity2After], capacity);
      assert.deepEqual([record.score1After, record.score2After], scores);
    }
  }
  assert.deepEqual(log.totals, totals);
});

test('equal valid offers always favor seat one', () => {
  const ties = engine.runDuel('Sprint', 'Sprint', 'TIES').records.filter(r => r.tie);
  assert.ok(ties.length > 0);
  for (const record of ties) {
    assert.ok(record.valid1 && record.valid2);
    assert.equal(record.bid1, record.bid2);
    assert.equal(record.winnerSeat, 1);
  }
});

test('league plays each ordered pair once and awards 3/1/0', () => {
  const { table, matches } = engine.leaderboard('TEST-LEAGUE');
  const count = engine.getBotNames().length;
  assert.equal(table.length, count);
  assert.ok(count >= 5);
  for (const bot of ['Sprint', 'Marge', 'Taktik v1', 'Taktik v2', 'Zufall-fix']) {
    assert.ok(engine.getBotNames().includes(bot));
  }
  if (count === 5) {
    assert.deepEqual(table.map(row => [row.bot, row.points]), [
      ['Marge', 18], ['Taktik v2', 18], ['Taktik v1', 15], ['Zufall-fix', 9], ['Sprint', 0],
    ]);
  }
  assert.equal(matches.length, count * (count - 1));
  assert.equal(new Set(matches.map(({ a, b }) => JSON.stringify([a, b]))).size, matches.length);
  matches.forEach((match, i) => assert.equal(match.seed, 'TEST-LEAGUE-' + (i + 1)));
  for (const row of table) {
    assert.equal(row.matches, 2 * (count - 1));
    assert.equal(row.points, row.wins * 3 + row.draws);
    assert.equal(row.wins + row.draws + row.losses, row.matches);
    assert.ok(row.averageScore >= 0);
    assert.equal(row.averageScore, Number((row.scoreTotal / row.matches).toFixed(2)));
  }
});

test('comparison uses the same seed and identifies every changed winner or seat', () => {
  for (const row of engine.compareVersions()) {
    const before = engine.runDuel('Taktik v1', row.opponent, row.seed);
    const after = engine.runDuel('Taktik v2', row.opponent, row.seed);
    assert.equal(row.v1Hash, before.hash);
    assert.equal(row.v2Hash, after.hash);
    assert.equal(row.delta, after.totals['Taktik v2'] - before.totals['Taktik v1']);
    const changed = before.records.flatMap((record, i) => {
      const next = after.records[i];
      return record.winner !== next.winner || record.winnerSeat !== next.winnerSeat ? [i + 1] : [];
    });
    assert.deepEqual(row.changedOrders.map(item => item.order), changed);
  }
});

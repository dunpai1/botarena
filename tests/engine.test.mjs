import test from 'node:test';
import assert from 'node:assert/strict';
import engine from '../game/engine.js';

test('orders obey the 30-order shape and deterministic seed', () => {
  const a = engine.generateOrders('SHAPE');
  const b = engine.generateOrders('SHAPE');
  assert.equal(a.length, 30);
  assert.deepEqual(a, b);
  for (const order of a) {
    assert.ok(order.units >= 1 && order.units <= 5);
    assert.ok(order.ceiling >= 8 && order.ceiling <= 28);
  }
});

test('bid validity enforces cost, ceiling, integer and capacity', () => {
  const order = { units: 3, ceiling: 15 };
  assert.equal(engine.validateBid(9, order, 3).valid, false);
  assert.equal(engine.validateBid(10, order, 3).valid, true);
  assert.equal(engine.validateBid(16, order, 3).valid, false);
  assert.equal(engine.validateBid(10.5, order, 3).valid, false);
  assert.equal(engine.validateBid(10, order, 2).valid, false);
  assert.equal(engine.validateBid(null, order, 3).valid, false);
});

test('duel contains both seat orders and conserves capacity', () => {
  const log = engine.runDuel('Sprint', 'Marge', 'SEAT-SWAP');
  assert.equal(log.records.length, 60);
  assert.equal(log.records[0].leg, 1);
  assert.equal(log.records[30].leg, 2);
  assert.equal(log.records[0].seat1, 'Sprint');
  assert.equal(log.records[30].seat1, 'Marge');
  for (const record of log.records) {
    assert.ok(record.capacity1After >= 0 && record.capacity1After <= 24);
    assert.ok(record.capacity2After >= 0 && record.capacity2After <= 24);
    if (record.winnerSeat === 1) assert.equal(record.earned, record.bid1 - record.order.units * 3);
    if (record.winnerSeat === 2) assert.equal(record.earned, record.bid2 - record.order.units * 3);
  }
});

test('same seed and bots produce the same complete log and hash', () => {
  const one = engine.runDuel('Taktik v2', 'Zufall-fix', 'REPEATABLE');
  const two = engine.runDuel('Taktik v2', 'Zufall-fix', 'REPEATABLE');
  assert.equal(one.hash, two.hash);
  assert.deepEqual(one.records, two.records);
  assert.notEqual(one.hash, engine.runDuel('Taktik v2', 'Zufall-fix', 'DIFFERENT').hash);
});

test('leaderboard math has eight matches per bot and valid points', () => {
  const data = engine.leaderboard('TEST-LEAGUE');
  assert.equal(data.table.length, 5);
  for (const row of data.table) {
    assert.equal(row.matches, 8);
    assert.equal(row.points, row.wins * 3 + row.draws);
    assert.equal(row.wins + row.draws + row.losses, row.matches);
    assert.ok(row.averageScore >= 0);
  }
  assert.equal(data.matches.length, 20);
});

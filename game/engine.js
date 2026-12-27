// Classic script for file:// pages and CommonJS for the Node test runner.
(function (root) {
  'use strict';
  const COST_PER_UNIT = 3;
  const START_CAPACITY = 24;
  const ORDER_COUNT = 30;

  // Version 1 hashes JavaScript UTF-16 code units with 32-bit multiplication.
  function fingerprint(text) {
    let value = 2166136261;
    for (let i = 0; i < text.length; i++) {
      value = Math.imul(value ^ text.charCodeAt(i), 16777619);
    }
    return value >>> 0;
  }

  function hashString(text) {
    return fingerprint(text).toString(16).padStart(8, '0').toUpperCase();
  }

  function seedNumber(seed) {
    // Xorshift would stay at zero forever.
    return fingerprint(String(seed ?? '')) || 0x9e3779b9;
  }

  function generateOrders(seed) {
    let state = seedNumber(seed);
    function draw(range) {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return Math.floor((state >>> 0) / 4294967296 * range);
    }
    // Draw units before ceiling. Reversing the draws changes every replay.
    return Array.from({ length: ORDER_COUNT }, (_, index) => ({
      id: index + 1, units: 1 + draw(5), ceiling: 8 + draw(21),
    }));
  }

  function costFor(order) {
    return order.units * COST_PER_UNIT;
  }

  // Built-ins choose a margin within the available profit range.
  function withMargin(choose) {
    return state => {
      const cost = costFor(state.order);
      const room = state.order.ceiling - cost;
      if (state.capacity < state.order.units || room <= 0) return null;
      return cost + Math.max(1, Math.min(room, choose(state, room)));
    };
  }

  // Registry order also determines league pairings and their seed suffixes.
  const bots = new Map([
    ['Sprint', withMargin(() => 1)],
    ['Marge', withMargin((state, room) => Math.floor(room * 0.62))],
    ['Taktik v1', withMargin(({ ordersLeft, capacity }, room) => {
      const pressure = ordersLeft <= 8 ? 0 : capacity <= 8 ? 2 : 1;
      return pressure + Math.floor(room * 0.34);
    })],
    ['Taktik v2', withMargin(({ ordersLeft, capacity, order }, room) => {
      const reserve = Math.max(0, ordersLeft - 1) * 0.55;
      const scarcity = capacity - reserve < order.units ? 3 : 0;
      return Math.floor(room * 0.23) + scarcity;
    })],
    ['Zufall-fix', withMargin((state, room) => {
      const { seed, botName, order, capacity, opponentCapacity } = state;
      const salt = `${seed}|${botName}|${order.id}|${capacity}|${opponentCapacity}`;
      return seedNumber(salt) % (room + 1);
    })],
  ]);

  function getBotNames() {
    return Array.from(bots.keys());
  }

  function getBot(name) {
    return bots.get(name) || bots.get('Sprint');
  }

  function validateBid(bid, order, capacity) {
    const cost = costFor(order);
    let reason = 'valid';
    if (bid == null) reason = 'pass';
    else if (!Number.isInteger(bid)) reason = 'not an integer';
    else if (capacity < order.units) reason = 'capacity too low';
    else if (bid <= cost) reason = `at or below cost (${cost})`;
    else if (bid > order.ceiling) reason = 'above ceiling';
    return { valid: reason === 'valid' && capacity >= order.units && bid <= order.ceiling && bid > cost, reason, cost };
  }

  function newSeat(name) {
    return { name, bot: getBot(name), capacity: START_CAPACITY, score: 0 };
  }

  function offer(turn, player, opponent) {
    const raw = player.bot({
      ...turn, botName: player.name, opponentName: opponent.name,
      capacity: player.capacity, opponentCapacity: opponent.capacity,
      score: player.score, opponentScore: opponent.score,
    });
    // The v1 runner rounds bot output before the strict integer check.
    const bid = raw == null ? null : Math.round(raw);
    return { bid, ...validateBid(bid, turn.order, player.capacity) };
  }

  function playOrder(turn, first, second) {
    // Both bids use pre-order balances. Seat 1 wins equal valid bids.
    const a = offer(turn, first, second);
    const b = offer(turn, second, first);
    const tie = a.valid && b.valid && a.bid === b.bid;
    let winnerSeat = null;
    if (a.valid && (!b.valid || a.bid <= b.bid)) winnerSeat = 1;
    else if (b.valid) winnerSeat = 2;

    let winner = null;
    let earned = 0;
    let why = 'Both bids pass or are invalid';
    if (winnerSeat) {
      const player = winnerSeat === 1 ? first : second;
      const winningOffer = winnerSeat === 1 ? a : b;
      winner = player.name;
      earned = winningOffer.bid - winningOffer.cost;
      player.capacity -= turn.order.units;
      player.score += earned;
      why = tie ? `Tie at ${a.bid}; seat priority gives seat 1` : `${winner} has the lower valid bid`;
    }

    // Keep field insertion order stable throughout the serialized v1 log.
    return {
      leg: turn.legIndex, orderIndex: turn.orderIndex, order: { ...turn.order },
      seat1: first.name, seat2: second.name, bid1: a.bid, bid2: b.bid,
      valid1: a.valid, valid2: b.valid, reason1: a.reason, reason2: b.reason,
      winnerSeat, winner, earned, tie, why,
      capacity1After: first.capacity, capacity2After: second.capacity,
      score1After: first.score, score2After: second.score,
    };
  }

  function playLeg(bot1Name, bot2Name, orders, seed, legIndex) {
    const first = newSeat(bot1Name);
    const second = newSeat(bot2Name);
    const records = orders.map((order, orderIndex) => {
      const ordersLeft = orders.length - orderIndex;
      return playOrder({ order, seed, orderIndex, ordersLeft, legIndex }, first, second);
    });
    return {
      bot1Name, bot2Name, score1: first.score, score2: second.score,
      capacity1: first.capacity, capacity2: second.capacity, records,
    };
  }

  function runDuel(botA, botB, input) {
    const seed = String(input == null || input === '' ? 'BOTARENA-001' : input);
    const orders = generateOrders(seed);
    // Replay the same orders with fresh balances and reversed priority.
    const forward = playLeg(botA, botB, orders, seed, 1);
    const reverse = playLeg(botB, botA, orders, seed, 2);
    const records = forward.records.concat(reverse.records);
    const totals = {};
    totals[botA] = forward.score1 + reverse.score2;
    totals[botB] = forward.score2 + reverse.score1;
    const difference = totals[botA] - totals[botB];
    const outcome = difference > 0 ? 'A wins' : difference < 0 ? 'B wins' : 'draw';
    const log = { version: 1, seed, botA, botB, orders, records, legs: [forward, reverse], totals, outcome };
    log.hash = hashString(JSON.stringify(log));
    return log;
  }

  function summarize({ botA, botB, totals, outcome, hash, records }) {
    return { botA, botB, scoreA: totals[botA], scoreB: totals[botB], outcome, hash, records: records.length };
  }

  function updateStanding(row, score, against) {
    row.matches++;
    row.scoreTotal += score;
    if (score > against) {
      row.wins++;
      row.points += 3;
    } else if (score === against) {
      row.draws++;
      row.points++;
    } else {
      row.losses++;
    }
  }

  function leaderboard(seedPrefix) {
    const names = getBotNames();
    const rows = names.map(bot => ({
      bot, wins: 0, draws: 0, losses: 0, points: 0, scoreTotal: 0, matches: 0,
    }));
    const matches = [];
    function match(left, right) {
      const a = left.bot;
      const b = right.bot;
      const seed = `${seedPrefix || 'LEAGUE'}-${matches.length + 1}`;
      const { scoreA, scoreB, outcome, hash } = summarize(runDuel(a, b, seed));
      updateStanding(left, scoreA, scoreB);
      updateStanding(right, scoreB, scoreA);
      matches.push({ seed, a, b, scoreA, scoreB, outcome, hash });
    }
    // Each pair plays two independently seeded duels, each with two legs.
    rows.forEach((left, index) => {
      for (const right of rows.slice(index + 1)) {
        match(left, right);
        match(right, left);
      }
    });
    const table = rows.map(row => ({
      ...row, averageScore: Number((row.scoreTotal / row.matches).toFixed(2)),
    }));
    table.sort((a, b) => b.points - a.points || b.averageScore - a.averageScore || a.bot.localeCompare(b.bot));
    return { table, matches };
  }

  function compareVersions(opponents, seeds) {
    const schedule = seeds || ['COMPARE-A', 'COMPARE-B', 'COMPARE-C'];
    return (opponents || ['Sprint', 'Marge', 'Zufall-fix']).map((opponent, index) => {
      const seed = schedule[index % schedule.length];
      const v1 = runDuel('Taktik v1', opponent, seed);
      const v2 = runDuel('Taktik v2', opponent, seed);
      const changedOrders = [];
      v1.records.forEach((before, i) => {
        const after = v2.records[i];
        if (before.winner === after.winner && before.winnerSeat === after.winnerSeat) return;
        changedOrders.push({
          order: i + 1, leg: before.leg,
          v1Winner: before.winner || 'none', v2Winner: after.winner || 'none',
          v1Bids: [before.bid1, before.bid2], v2Bids: [after.bid1, after.bid2],
        });
      });
      const v1Score = v1.totals['Taktik v1'];
      const v2Score = v2.totals['Taktik v2'];
      return {
        opponent, seed, v1Score, v2Score, delta: v2Score - v1Score,
        v1Outcome: v1.outcome, v2Outcome: v2.outcome, changedOrders,
        v1Hash: v1.hash, v2Hash: v2.hash,
      };
    });
  }

  const api = {
    COST_PER_UNIT, START_CAPACITY, ORDER_COUNT, getBotNames, getBot,
    generateOrders, validateBid, runDuel, summarize, leaderboard, compareVersions, hashString,
  };
  root.BotArenaEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);

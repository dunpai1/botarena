/* BotArena deterministic rules engine. Ships with no external dependencies. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BotArenaEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const COST_PER_UNIT = 3;
  const START_CAPACITY = 24;
  const ORDER_COUNT = 30;
  const BOT_NAMES = ['Sprint', 'Marge', 'Taktik v1', 'Taktik v2', 'Zufall-fix'];

  function hashString(text) {
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < text.length; i += 1) {
      const c = text.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= (c + i) & 255;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    h1 >>>= 0;
    h2 >>>= 0;
    return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).slice(0, 8).toUpperCase();
  }

  function seedNumber(seed) {
    const s = String(seed == null ? '' : seed);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0 || 0x9e3779b9;
  }

  function rngFrom(seed) {
    let state = seedNumber(seed);
    return function random() {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      state >>>= 0;
      return state / 4294967296;
    };
  }

  function generateOrders(seed) {
    const random = rngFrom(seed);
    const orders = [];
    for (let i = 0; i < ORDER_COUNT; i += 1) {
      const units = 1 + Math.floor(random() * 5);
      const ceiling = 8 + Math.floor(random() * 21);
      orders.push({ id: i + 1, units, ceiling });
    }
    return orders;
  }

  function clampBid(value, order, capacity) {
    if (capacity < order.units) return null;
    const cost = order.units * COST_PER_UNIT;
    const bid = Math.round(Number(value));
    if (!Number.isFinite(bid) || bid <= cost || bid > order.ceiling) return null;
    return bid;
  }

  function costFor(order) { return order.units * COST_PER_UNIT; }

  function sprint(state) {
    const cost = costFor(state.order);
    if (state.capacity < state.order.units || state.order.ceiling <= cost) return null;
    return cost + 1;
  }

  function marge(state) {
    const cost = costFor(state.order);
    if (state.capacity < state.order.units || state.order.ceiling <= cost) return null;
    const room = state.order.ceiling - cost;
    return cost + Math.max(1, Math.floor(room * 0.62));
  }

  function taktikV1(state) {
    const cost = costFor(state.order);
    if (state.capacity < state.order.units || state.order.ceiling <= cost) return null;
    const pressure = state.ordersLeft <= 8 ? 0 : state.capacity <= 8 ? 2 : 1;
    return cost + Math.max(1, Math.min(state.order.ceiling - cost, pressure + Math.floor((state.order.ceiling - cost) * 0.34)));
  }

  function taktikV2(state) {
    const cost = costFor(state.order);
    if (state.capacity < state.order.units || state.order.ceiling <= cost) return null;
    const reserve = Math.max(0, state.ordersLeft - 1) * 0.55;
    const scarcity = state.capacity - reserve < state.order.units ? 3 : 0;
    const room = state.order.ceiling - cost;
    return cost + Math.max(1, Math.min(room, Math.floor(room * 0.23) + scarcity));
  }

  function zufallFix(state) {
    const cost = costFor(state.order);
    if (state.capacity < state.order.units || state.order.ceiling <= cost) return null;
    const room = state.order.ceiling - cost;
    const salt = seedNumber(`${state.seed}|${state.botName}|${state.order.id}|${state.capacity}|${state.opponentCapacity}`);
    const pick = salt % (room + 1);
    return cost + Math.max(1, pick);
  }

  const botFunctions = {
    Sprint: sprint,
    Marge: marge,
    'Taktik v1': taktikV1,
    'Taktik v2': taktikV2,
    'Zufall-fix': zufallFix
  };

  function getBotNames() { return BOT_NAMES.slice(); }
  function getBot(name) { return botFunctions[name] || sprint; }

  function validateBid(bid, order, capacity) {
    const cost = costFor(order);
    const valid = bid !== null && bid !== undefined && Number.isInteger(bid) && bid > cost && bid <= order.ceiling && capacity >= order.units;
    let reason = 'pass';
    if (bid !== null && bid !== undefined) {
      if (!Number.isInteger(bid)) reason = 'not an integer';
      else if (capacity < order.units) reason = 'capacity too low';
      else if (bid <= cost) reason = `at or below cost (${cost})`;
      else if (bid > order.ceiling) reason = 'above ceiling';
      else reason = 'valid';
    }
    return { valid, reason, cost };
  }

  function playLeg(bot1Name, bot2Name, orders, seed, legIndex) {
    let cap1 = START_CAPACITY;
    let cap2 = START_CAPACITY;
    let score1 = 0;
    let score2 = 0;
    const records = [];
    const bot1 = getBot(bot1Name);
    const bot2 = getBot(bot2Name);
    for (let i = 0; i < orders.length; i += 1) {
      const order = orders[i];
      const base = { order, seed, orderIndex: i, ordersLeft: orders.length - i, legIndex };
      const raw1 = bot1({ ...base, botName: bot1Name, opponentName: bot2Name, capacity: cap1, opponentCapacity: cap2, score: score1, opponentScore: score2 });
      const raw2 = bot2({ ...base, botName: bot2Name, opponentName: bot1Name, capacity: cap2, opponentCapacity: cap1, score: score2, opponentScore: score1 });
      const bid1 = raw1 == null ? null : Math.round(raw1);
      const bid2 = raw2 == null ? null : Math.round(raw2);
      const check1 = validateBid(bid1, order, cap1);
      const check2 = validateBid(bid2, order, cap2);
      let winnerSeat = null;
      if (check1.valid && check2.valid) winnerSeat = bid1 <= bid2 ? 1 : 2;
      else if (check1.valid) winnerSeat = 1;
      else if (check2.valid) winnerSeat = 2;
      let winner = null;
      let earned = 0;
      if (winnerSeat === 1) {
        winner = bot1Name;
        cap1 -= order.units;
        earned = bid1 - check1.cost;
        score1 += earned;
      } else if (winnerSeat === 2) {
        winner = bot2Name;
        cap2 -= order.units;
        earned = bid2 - check2.cost;
        score2 += earned;
      }
      const tie = check1.valid && check2.valid && bid1 === bid2;
      let why = winnerSeat == null ? 'Both bids pass or are invalid' : tie ? `Tie at ${bid1}; seat priority gives seat 1` : winnerSeat === 1 ? `${bot1Name} has the lower valid bid` : `${bot2Name} has the lower valid bid`;
      records.push({
        leg: legIndex,
        orderIndex: i,
        order: { ...order },
        seat1: bot1Name,
        seat2: bot2Name,
        bid1,
        bid2,
        valid1: check1.valid,
        valid2: check2.valid,
        reason1: check1.reason,
        reason2: check2.reason,
        winnerSeat,
        winner,
        earned,
        tie,
        why,
        capacity1After: cap1,
        capacity2After: cap2,
        score1After: score1,
        score2After: score2
      });
    }
    return { bot1Name, bot2Name, score1, score2, capacity1: cap1, capacity2: cap2, records };
  }

  function runDuel(botAName, botBName, seed) {
    const normalizedSeed = String(seed == null || seed === '' ? 'BOTARENA-001' : seed);
    const orders = generateOrders(normalizedSeed);
    const leg1 = playLeg(botAName, botBName, orders, normalizedSeed, 1);
    const leg2 = playLeg(botBName, botAName, orders, normalizedSeed, 2);
    const records = leg1.records.concat(leg2.records);
    const totals = {};
    totals[botAName] = leg1.score1 + leg2.score2;
    totals[botBName] = leg1.score2 + leg2.score1;
    let outcome = 'draw';
    if (totals[botAName] > totals[botBName]) outcome = 'A wins';
    if (totals[botBName] > totals[botAName]) outcome = 'B wins';
    const log = { version: 1, seed: normalizedSeed, botA: botAName, botB: botBName, orders, records, legs: [leg1, leg2], totals, outcome };
    log.hash = hashString(JSON.stringify(log));
    return log;
  }

  function summarize(log) {
    const a = log.totals[log.botA];
    const b = log.totals[log.botB];
    return { botA: log.botA, botB: log.botB, scoreA: a, scoreB: b, outcome: log.outcome, hash: log.hash, records: log.records.length };
  }

  function leaderboard(seedPrefix) {
    const names = getBotNames();
    const rows = {};
    names.forEach(name => { rows[name] = { bot: name, wins: 0, draws: 0, losses: 0, points: 0, scoreTotal: 0, matches: 0 }; });
    const matches = [];
    let index = 0;
    for (let i = 0; i < names.length; i += 1) {
      for (let j = i + 1; j < names.length; j += 1) {
        for (let seat = 0; seat < 2; seat += 1) {
          const a = seat === 0 ? names[i] : names[j];
          const b = seat === 0 ? names[j] : names[i];
          const duel = runDuel(a, b, `${seedPrefix || 'LEAGUE'}-${index + 1}`);
          const sa = duel.totals[a];
          const sb = duel.totals[b];
          rows[a].matches += 1; rows[b].matches += 1;
          rows[a].scoreTotal += sa; rows[b].scoreTotal += sb;
          if (sa > sb) { rows[a].wins += 1; rows[a].points += 3; rows[b].losses += 1; }
          else if (sb > sa) { rows[b].wins += 1; rows[b].points += 3; rows[a].losses += 1; }
          else { rows[a].draws += 1; rows[b].draws += 1; rows[a].points += 1; rows[b].points += 1; }
          matches.push({ seed: duel.seed, a, b, scoreA: sa, scoreB: sb, outcome: duel.outcome, hash: duel.hash });
          index += 1;
        }
      }
    }
    const table = Object.values(rows).map(row => ({ ...row, averageScore: Number((row.scoreTotal / row.matches).toFixed(2)) })).sort((x, y) => y.points - x.points || y.averageScore - x.averageScore || x.bot.localeCompare(y.bot));
    return { table, matches };
  }

  function compareVersions(opponents, seeds) {
    const versus = opponents || ['Sprint', 'Marge', 'Zufall-fix'];
    const usedSeeds = seeds || ['COMPARE-A', 'COMPARE-B', 'COMPARE-C'];
    const comparisons = [];
    versus.forEach((opponent, i) => {
      const seed = usedSeeds[i % usedSeeds.length];
      const v1 = runDuel('Taktik v1', opponent, seed);
      const v2 = runDuel('Taktik v2', opponent, seed);
      const changedOrders = [];
      for (let n = 0; n < v1.records.length; n += 1) {
        const r1 = v1.records[n];
        const r2 = v2.records[n];
        if (r1.winner !== r2.winner || r1.winnerSeat !== r2.winnerSeat) changedOrders.push({ order: n + 1, leg: r1.leg, v1Winner: r1.winner || 'none', v2Winner: r2.winner || 'none', v1Bids: [r1.bid1, r1.bid2], v2Bids: [r2.bid1, r2.bid2] });
      }
      comparisons.push({ opponent, seed, v1Score: v1.totals['Taktik v1'], v2Score: v2.totals['Taktik v2'], delta: v2.totals['Taktik v2'] - v1.totals['Taktik v1'], v1Outcome: v1.outcome, v2Outcome: v2.outcome, changedOrders, v1Hash: v1.hash, v2Hash: v2.hash });
    });
    return comparisons;
  }

  return { COST_PER_UNIT, START_CAPACITY, ORDER_COUNT, getBotNames, getBot, generateOrders, validateBid, runDuel, summarize, leaderboard, compareVersions, hashString };
});

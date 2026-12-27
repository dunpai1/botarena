(() => {
  'use strict'
  const COST_PER_UNIT = 3, START_CAPACITY = 24, ORDER_COUNT = 30
  function hashString(text) {
    let h = 2166136261
    for (let i = 0; i < text.length; i++)
      h = Math.imul(h ^ text.charCodeAt(i), 16777619)
    return (h >>> 0).toString(16).padStart(8, '0')
  }
  function generateOrders(seed) {
    let x = parseInt(hashString(String(seed)), 16)
    function roll(n) {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0
      return Math.floor(x / 4294967296 * n)
    }
    return Array.from({length: ORDER_COUNT}, (_, i) =>
      ({id: i + 1, units: roll(5) + 1, ceiling: roll(21) + 8}))
  }
  const cost = order => COST_PER_UNIT * order.units
  function validateBid(bid, order, capacity) {
    return Number.isInteger(bid) && bid > cost(order) &&
      bid <= order.ceiling && capacity >= order.units
  }
  function quote(s, fraction) {
    const base = cost(s.order)
    const bid = base + Math.max(1, Math.round((s.order.ceiling - base) * fraction))
    return validateBid(bid, s.order, s.capacity) ? bid : null
  }
  const bots = {
    Sprint: s => quote(s, 0),
    Marge: s => quote(s, .62),
    'Taktik v1': s => quote(s, s.opponentCapacity < s.order.units ? 1 :
      s.capacity < s.ordersLeft ? .55 : .32),
    'Taktik v2': s => {
      const {order, capacity, ordersLeft} = s
      if (capacity - order.units < ordersLeft * .6 &&
          order.ceiling - cost(order) < 4 * order.units) return null
      return quote(s, s.opponentCapacity < order.units ? 1 :
        capacity < ordersLeft ? .51 : .29)
    },
    'Zufall-fix': s => quote(s, parseInt(hashString(JSON.stringify(s)), 16) / 4294967296)
  }
  const getBotNames = () => Object.keys(bots)
  function runDuel(a, b, seed = 'Atlas') {
    const names = [a, b]
    if (!names.every(n => getBotNames().includes(n)) || typeof seed !== 'string')
      throw new Error('Expected two built-in bots and a seed string.')
    const orders = generateOrders(seed), scores = [0, 0], records = []
    for (const first of [0, 1]) {
      const capacity = [START_CAPACITY, START_CAPACITY]
      orders.forEach((order, i) => {
        const bids = names.map((botName, j) => bots[botName]({
          order: {...order}, capacity: capacity[j], opponentCapacity: capacity[1-j],
          ordersLeft: orders.length - i - 1, score: scores[j], opponentScore: scores[1-j],
          seed, orderIndex: i, botName
        }))
        const valid = bids.map((bid, j) => validateBid(bid, order, capacity[j]))
        let winner = null
        for (const j of [first, 1-first])
          if (valid[j] && (winner === null || bids[j] < bids[winner])) winner = j
        const profit = winner === null ? 0 : bids[winner] - cost(order)
        if (winner !== null) {
          capacity[winner] -= order.units
          scores[winner] += profit
        }
        records.push({leg: first + 1, first, order, bids, valid, winner, profit,
          capacity: [...capacity], scores: [...scores]})
      })
    }
    const log = {names, seed, records, scores,
      winner: scores[0] === scores[1] ? null : Number(scores[1] > scores[0])}
    return {...log, hash: hashString(JSON.stringify(log))}
  }
  function leaderboard(seed = 'Atlas') {
    const rows = getBotNames().map(name => ({name, matches:0, wins:0, draws:0,
      losses:0, points:0, total:0}))
    rows.forEach((a, i) => {
      for (const b of rows.slice(i + 1)) {
        const duel = runDuel(a.name, b.name, seed)
        ;[a,b].forEach((row,j) => {
          row.matches++
          row.total += duel.scores[j]
          if (duel.winner === null) row.draws++
          else if (duel.winner === j) row.wins++
          else row.losses++
          row.points = row.wins * 3 + row.draws
          row.average = row.total / row.matches
        })
      }
    })
    return rows.sort((a,b) => b.points - a.points || b.average - a.average)
  }
  function compareVersions(seeds = ['Atlas','Metro','Harbor']) {
    return seeds.flatMap(seed => ['Sprint','Marge','Zufall-fix'].map(opponent => {
      const v1 = runDuel('Taktik v1', opponent, seed)
      const v2 = runDuel('Taktik v2', opponent, seed)
      const changes = []
      v1.records.forEach(({leg,order,winner},i) => {
        const next = v2.records[i].winner
        if (next !== winner) changes.push({leg, id: order.id, before:winner, after:next})
      })
      return {seed, opponent, v1:v1.scores[0], v2:v2.scores[0],
        delta:v2.scores[0]-v1.scores[0], changes}
    }))
  }
  const api = {COST_PER_UNIT, START_CAPACITY, ORDER_COUNT, getBotNames,
    generateOrders, validateBid, runDuel, leaderboard, compareVersions, hashString}
  if (typeof window !== 'undefined') window.BotArenaEngine = api
  if (typeof module !== 'undefined') module.exports = api
})()

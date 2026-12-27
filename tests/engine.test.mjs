import test from 'node:test'
import assert from 'node:assert/strict'
import E from '../game/engine.js'

test('seeded order ranges and identifiers', () => {
  const orders = E.generateOrders('east')
  assert.equal(orders.length,30)
  assert.deepEqual(orders,E.generateOrders('east'))
  assert.notDeepEqual(orders,E.generateOrders('west'))
  orders.forEach(({id,units,ceiling},i) => {
    assert.equal(id,i+1)
    assert.ok(Number.isInteger(units) && units>=1 && units<=5)
    assert.ok(Number.isInteger(ceiling) && ceiling>=8 && ceiling<=28)
  })
})

test('strict cost, inclusive ceiling and capacity', () => {
  const order = {units:3,ceiling:15}
  for (const bid of [null,9,10.5,'10',16,NaN])
    assert.equal(E.validateBid(bid,order,3),false)
  for (const bid of [10,15]) assert.ok(E.validateBid(bid,order,3))
  assert.equal(E.validateBid(10,order,2),false)
})

test('equal bids favor seat one and capacity resets on swap', () => {
  const d = E.runDuel('Sprint','Sprint')
  assert.equal(d.records.length,60)
  assert.equal(d.winner,null)
  for (let i=0;i<30;i++) {
    const a = d.records[i], b = d.records[i+30]
    assert.deepEqual(a.order,b.order)
    assert.equal(a.first,0)
    assert.equal(b.first,1)
    assert.deepEqual(a.capacity,[...b.capacity].reverse())
    for (const r of [a,b]) {
      if (r.valid.every(Boolean)) assert.equal(r.winner,r.first)
      if (!r.valid.some(Boolean)) assert.equal(r.winner,null)
    }
  }
})

test('reproducible log and hash, accounting for every award', () => {
  const play = () => E.runDuel('Taktik v2','Zufall-fix','東京')
  const {hash,...log} = play()
  assert.deepEqual(play(),{...log,hash})
  assert.equal(hash,E.hashString(JSON.stringify(log)))
  let capacity
  const scores = [0,0]
  for (const r of log.records) {
    if (r.order.id===1) capacity = [24,24]
    const winner = [r.first,1-r.first].filter(j=>E.validateBid(r.bids[j],r.order,capacity[j]))
      .sort((a,b)=>r.bids[a]-r.bids[b])[0] ?? null
    assert.equal(r.winner,winner)
    if (winner!==null) {
      capacity[winner] -= r.order.units
      scores[winner] += r.bids[winner]-3*r.order.units
    }
    assert.deepEqual(capacity,r.capacity)
    assert.deepEqual(scores,r.scores)
  }
  assert.deepEqual(log.scores,scores)
})

test('league balances results and points', () => {
  const rows = E.leaderboard()
  assert.equal(rows.length,E.getBotNames().length)
  let balance = 0
  for (const r of rows) {
    assert.equal(r.matches,rows.length-1)
    assert.equal(r.wins+r.losses+r.draws,r.matches)
    assert.equal(r.points,3*r.wins+r.draws)
    assert.equal(r.average,r.total/r.matches)
    balance += r.wins-r.losses
  }
  assert.equal(balance,0)
})

test('version changes match direct simulation', () => {
  const rows = E.compareVersions()
  assert.equal(rows.length,9)
  for (const r of rows) {
    const [a,b] = [1,2].map(v=>E.runDuel('Taktik v'+v,r.opponent,r.seed))
    assert.equal(r.delta,b.scores[0]-a.scores[0])
    assert.deepEqual(r.changes,a.records.flatMap(({leg,order,winner},i)=>{
      const after = b.records[i].winner
      return winner===after ? [] : [{leg,id:order.id,before:winner,after}]
    }))
  }
})

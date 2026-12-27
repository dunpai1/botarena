(function () {
  'use strict';
  const E = window.BotArenaEngine;
  const names = E.getBotNames();
  const state = { duel: null, arenaIndex: 0, replay: null, replayIndex: 0, timer: null };
  const $ = id => document.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bid = value => value == null ? 'PASS' : String(value);
  const pct = value => `${Math.max(0, Math.min(100, Math.round(value / E.START_CAPACITY * 100)))}%`;

  function fillBotSelect(select) {
    if (!select) return;
    select.innerHTML = names.map(name => `<option>${esc(name)}</option>`).join('');
  }
  ['arena-a','arena-b','replay-a','replay-b'].forEach(id => fillBotSelect($(id)));
  $('arena-a').value = 'Taktik v2'; $('arena-b').value = 'Marge';
  $('replay-a').value = 'Taktik v2'; $('replay-b').value = 'Marge';

  function defaultDuel() { state.duel = E.runDuel($('arena-a').value, $('arena-b').value, $('arena-seed').value); state.arenaIndex = 0; renderArena(); }
  function recordAt(log, index) { return log && log.records.length ? log.records[Math.max(0, Math.min(log.records.length - 1, index))] : null; }
  function matchBadge(outcome) { const c = outcome === 'draw' ? 'draw' : 'winner'; return `<span class="${c}">${esc(outcome)}</span>`; }

  function renderArena() {
    const log = state.duel;
    if (!log) return;
    const current = recordAt(log, state.arenaIndex);
    const isFinished = state.arenaIndex >= log.records.length;
    const r = current || log.records[log.records.length - 1];
    const stepNumber = isFinished ? log.records.length : state.arenaIndex + 1;
    const shownA = current ? (current.leg === 1 ? current.seat1 : current.seat2) : log.botA;
    const shownB = current ? (current.leg === 1 ? current.seat2 : current.seat1) : log.botB;
    const bidA = current ? (current.leg === 1 ? current.bid1 : current.bid2) : null;
    const bidB = current ? (current.leg === 1 ? current.bid2 : current.bid1) : null;
    const capA = current ? (current.leg === 1 ? current.capacity1After : current.capacity2After) : E.START_CAPACITY;
    const capB = current ? (current.leg === 1 ? current.capacity2After : current.capacity1After) : E.START_CAPACITY;
    const scoreA = current ? (current.leg === 1 ? current.score1After : current.score2After) : 0;
    const scoreB = current ? (current.leg === 1 ? current.score2After : current.score1After) : 0;
    const header = isFinished ? `Duel complete · ${log.outcome}` : `Order ${stepNumber} of ${log.records.length} · leg ${current.leg} · ${current.order.units} capacity units`;
    $('arena-card').innerHTML = `<div class="arena-head"><div><h2>${esc(header)}</h2><p>Seed <span class="mono">${esc(log.seed)}</span> · log hash <span class="mono">${esc(log.hash)}</span></p></div><span class="status-pill ${isFinished ? '' : 'live'}">${isFinished ? 'final' : 'live trace'}</span></div>
      <div class="metric-strip" style="margin-bottom:14px"><div class="metric"><small>${esc(log.botA)} total</small><b>${log.totals[log.botA]}</b></div><div class="metric"><small>${esc(log.botB)} total</small><b>${log.totals[log.botB]}</b></div><div class="metric"><small>outcome</small><b style="font-size:18px">${matchBadge(log.outcome)}</b></div><div class="metric"><small>orders traced</small><b>${stepNumber}/60</b></div></div>
      <div class="duel-board"><div class="seat a"><div class="seat-name"><span>${esc(shownA)}</span><span class="tag">seat A</span></div><div class="seat-bid ${bidA == null ? 'pass' : ''}">${esc(bid(bidA))}</div><small>bid · score ${scoreA}</small><div class="bar"><i style="width:${pct(capA)}"></i></div><p>capacity <b>${capA}</b> / ${E.START_CAPACITY}</p></div>
      <div class="center-order"><div class="order-number">${isFinished ? 'final result' : `order ${stepNumber}`}</div><div class="order-units">${r ? r.order.units : '—'}</div><div>capacity units</div><p>price ceiling <b>${r ? r.order.ceiling : '—'}</b> · cost ${r ? r.order.units * E.COST_PER_UNIT : '—'}</p><div class="winner-line">${current ? (current.winner ? `Winner · ${esc(current.winner)}` : 'No winner') : 'Press Step forward to reveal'}</div></div>
      <div class="seat b"><div class="seat-name"><span>${esc(shownB)}</span><span class="tag">seat B</span></div><div class="seat-bid ${bidB == null ? 'pass' : ''}">${esc(bid(bidB))}</div><small>bid · score ${scoreB}</small><div class="bar gold"><i style="width:${pct(capB)}"></i></div><p>capacity <b>${capB}</b> / ${E.START_CAPACITY}</p></div></div>
      <div style="height:16px"></div><div class="scroll"><table><thead><tr><th>#</th><th>leg</th><th>order</th><th>seat 1 / seat 2</th><th>winner</th><th>running score</th></tr></thead><tbody>${log.records.slice(0, stepNumber).slice(-9).map(x => `<tr><td>${x.orderIndex + 1}</td><td>${x.leg}</td><td>${x.order.units}u / ${x.order.ceiling}p</td><td class="mono">${esc(x.seat1)} ${bid(x.bid1)} · ${esc(x.seat2)} ${bid(x.bid2)}</td><td class="winner">${esc(x.winner || 'none')}</td><td>${x.score1After} · ${x.score2After}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No orders revealed yet.</td></tr>'}</tbody></table></div>`;
  }

  function clearTimer() { if (state.timer) { clearInterval(state.timer); state.timer = null; } }
  function startTimer() { clearTimer(); state.timer = setInterval(() => { if (!state.duel || state.arenaIndex >= state.duel.records.length) { clearTimer(); return; } state.arenaIndex += 1; renderArena(); }, 640); }
  $('new-duel').addEventListener('click', () => { clearTimer(); defaultDuel(); });
  $('arena-play').addEventListener('click', startTimer);
  $('arena-pause').addEventListener('click', clearTimer);
  $('arena-forward').addEventListener('click', () => { clearTimer(); if (state.arenaIndex < state.duel.records.length) state.arenaIndex += 1; renderArena(); });
  $('arena-back').addEventListener('click', () => { clearTimer(); if (state.arenaIndex > 0) state.arenaIndex -= 1; renderArena(); });

  function renderReplay() {
    const log = state.replay;
    if (!log) { $('replay-card').innerHTML = '<div class="empty">Load a duel to begin replay.</div>'; $('replay-summary').innerHTML = ''; return; }
    const r = recordAt(log, state.replayIndex);
    if (!r) return;
    $('replay-card').innerHTML = `<div class="arena-head"><div><h2>Order ${r.orderIndex + 1} · leg ${r.leg}</h2><p>Seed <span class="mono">${esc(log.seed)}</span> · hash <span class="mono">${esc(log.hash)}</span></p></div><span class="status-pill live">replay</span></div><div class="center-order"><div class="order-number">delivery order ${r.orderIndex + 1}</div><div class="order-units">${r.order.units}</div><div>units · ceiling ${r.order.ceiling} · cost ${r.order.units * E.COST_PER_UNIT}</div></div><div style="height:13px"></div><table><tbody><tr><th>Seat 1</th><td>${esc(r.seat1)}</td><td class="mono">${bid(r.bid1)}</td><td>${r.valid1 ? '<span class="winner">valid</span>' : '<span class="loss">' + esc(r.reason1) + '</span>'}</td></tr><tr><th>Seat 2</th><td>${esc(r.seat2)}</td><td class="mono">${bid(r.bid2)}</td><td>${r.valid2 ? '<span class="winner">valid</span>' : '<span class="loss">' + esc(r.reason2) + '</span>'}</td></tr></tbody></table><div class="winner-line" style="margin-top:15px">${r.winner ? `Winner · ${esc(r.winner)} · earns ${r.earned}` : 'No winner on this order'}</div>`;
    $('replay-explain').innerHTML = `<b>${esc(r.why)}</b><p style="margin-top:8px">Seat 1 has fixed priority when both valid integer bids match. Capacity after this order is ${r.capacity1After} for seat 1 and ${r.capacity2After} for seat 2.</p>`;
    $('replay-summary').innerHTML = `<div class="metric-strip"><div class="metric"><small>${esc(log.botA)} total</small><b>${log.totals[log.botA]}</b></div><div class="metric"><small>${esc(log.botB)} total</small><b>${log.totals[log.botB]}</b></div><div class="metric"><small>result</small><b style="font-size:18px">${matchBadge(log.outcome)}</b></div><div class="metric"><small>at order</small><b style="font-size:18px">${state.replayIndex + 1}/60</b></div></div>`;
  }
  $('load-replay').addEventListener('click', () => { state.replay = E.runDuel($('replay-a').value, $('replay-b').value, $('replay-seed').value); state.replayIndex = 0; renderReplay(); });
  $('replay-forward').addEventListener('click', () => { if (state.replay && state.replayIndex < state.replay.records.length - 1) state.replayIndex += 1; renderReplay(); });
  $('replay-back').addEventListener('click', () => { if (state.replay && state.replayIndex > 0) state.replayIndex -= 1; renderReplay(); });

  function renderLeaderboard() {
    const data = E.leaderboard('LEAGUE');
    $('leaderboard-table').innerHTML = `<div class="scroll"><table><thead><tr><th>#</th><th>bot</th><th>wins</th><th>draws</th><th>losses</th><th>league points</th><th>average score</th><th>matches</th></tr></thead><tbody>${data.table.map((row, i) => `<tr><td>${i + 1}</td><td><b>${esc(row.bot)}</b></td><td class="winner">${row.wins}</td><td class="draw">${row.draws}</td><td class="loss">${row.losses}</td><td><b>${row.points}</b></td><td>${row.averageScore}</td><td>${row.matches}</td></tr>`).join('')}</tbody></table></div>`;
  }
  $('refresh-league').addEventListener('click', renderLeaderboard);

  function renderCompare() {
    const rows = E.compareVersions();
    $('compare-results').innerHTML = rows.map(row => `<div class="card"><div class="label">Opponent</div><h2>${esc(row.opponent)}</h2><p>Seed <span class="mono">${esc(row.seed)}</span></p><div class="metric-strip"><div class="metric"><small>v1 score</small><b>${row.v1Score}</b></div><div class="metric"><small>v2 score</small><b>${row.v2Score}</b></div><div class="metric"><small>delta</small><b class="${row.delta >= 0 ? 'winner' : 'loss'}">${row.delta >= 0 ? '+' : ''}${row.delta}</b></div><div class="metric"><small>changed orders</small><b>${row.changedOrders.length}</b></div></div><p style="margin-top:13px">v1 ${matchBadge(row.v1Outcome)} · v2 ${matchBadge(row.v2Outcome)}</p><div class="changed-list">${row.changedOrders.length ? row.changedOrders.map(item => `<div><b>Order ${item.order}</b>, leg ${item.leg} · ${esc(item.v1Winner)} → ${esc(item.v2Winner)}<br><span class="mono">${item.v1Bids.join(' / ')} → ${item.v2Bids.join(' / ')}</span></div>`).join('') : '<span class="hint">No winner decisions changed.</span>'}</div></div>`).join('');
  }
  $('run-compare').addEventListener('click', renderCompare);

  const descriptions = { Sprint: 'Low, volume-first bids. It accepts the smallest profitable bid to keep winning orders.', Marge: 'Margin seeker. It bids into the upper half of the available room when an order is attractive.', 'Taktik v1': 'Capacity-aware planner that raises its bid under scarcity and relaxes near the end.', 'Taktik v2': 'A more reserve-conscious planner. It keeps a larger capacity buffer for future orders.', 'Zufall-fix': 'Seeded pseudo-random choices. The salt includes seed, order, capacity and opponent state.' };
  $('bot-cards').innerHTML = names.map(name => `<div style="padding:11px 0;border-bottom:1px solid var(--line)"><b>${esc(name)}</b><p>${esc(descriptions[name])}</p></div>`).join('');
  $('export-log').addEventListener('click', () => { if (!state.duel) defaultDuel(); const payload = JSON.stringify(state.duel, null, 2); $('log-io').value = payload; try { const blob = new Blob([payload], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `botarena-${state.duel.seed}.json`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 0); } catch (_) {} $('import-status').textContent = 'Exported current duel log to the text area and a JSON download.'; });
  $('import-log').addEventListener('click', () => { try { const parsed = JSON.parse($('log-io').value); if (!parsed || !Array.isArray(parsed.records) || !parsed.hash) throw new Error('not a BotArena duel log'); state.duel = parsed; state.arenaIndex = 0; $('import-status').textContent = `Imported ${parsed.records.length} records · hash ${parsed.hash}`; renderArena(); } catch (error) { $('import-status').textContent = `Import failed: ${error.message}`; } });

  const titles = { arena: ['Arena / live duel', 'Run sealed-bid delivery orders with reproducible logs.'], replay: ['Replay / rule trace', 'Step through any seed and see why each order was won or lost.'], leaderboard: ['Leaderboard / round robin', 'Eight deterministic matches per built-in bot.'], compare: ['Version comparison', 'Hold opponents and seeds constant while comparing Taktik versions.'], developer: ['Developer / bot interface', 'The rules, extension point and portable duel log format.'] };
  document.querySelectorAll('nav button').forEach(button => button.addEventListener('click', () => { clearTimer(); document.querySelectorAll('nav button').forEach(x => x.classList.remove('active')); document.querySelectorAll('.view').forEach(x => x.classList.remove('active')); button.classList.add('active'); const view = button.dataset.view; $(`view-${view}`).classList.add('active'); $('page-title').textContent = titles[view][0]; $('page-subtitle').textContent = titles[view][1]; if (view === 'leaderboard') renderLeaderboard(); if (view === 'compare') renderCompare(); }));
  defaultDuel(); renderReplay();
})();

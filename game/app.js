(function () {
  'use strict';
  const engine = window.BotArenaEngine;
  const names = engine.getBotNames();
  const byId = id => document.getElementById(id);
  const arena = { log: null, index: 0 };
  const replay = { log: null, index: 0 };
  let timer = null;

  // Imported logs and user seeds are plain text, including numeric fields.
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function escape(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => entities[char]);
  }

  function bid(value) {
    return value == null ? 'PASS' : escape(value);
  }

  function badge(outcome) {
    return `<span class="${outcome === 'draw' ? 'draw' : 'winner'}">${escape(outcome)}</span>`;
  }

  function metric(label, content) {
    return `<div class="metric"><small>${escape(label)}</small><b>${content}</b></div>`;
  }

  function summary(log, position, isReplay = false) {
    return `<div class="metric-strip">
      ${metric(log.botA + ' total', escape(log.totals[log.botA]))}
      ${metric(log.botB + ' total', escape(log.totals[log.botB]))}
      ${metric(isReplay ? 'result' : 'outcome', badge(log.outcome))}
      ${metric(isReplay ? 'at order' : 'orders traced', position + '/' + log.records.length)}
    </div>`;
  }

  function heading(log, title, status) {
    return `<div class="arena-head">
      <div><h2>${escape(title)}</h2>
        <p>Seed <span class="mono">${escape(log.seed)}</span> · log hash
        <span class="mono">${escape(log.hash)}</span></p>
      </div>
      <span class="status-pill ${status === 'final' ? '' : 'live'}">${status}</span>
    </div>`;
  }

  function selectedDuel(view) {
    return engine.runDuel(byId(view + '-a').value, byId(view + '-b').value, byId(view + '-seed').value);
  }

  // Arena columns stay with the bots. Replay and history follow physical seats.
  function seatCard(record, label) {
    const left = label === 'A';
    const seat = left === (record.leg === 1) ? 1 : 2;
    const capacity = record[`capacity${seat}After`];
    const score = record[`score${seat}After`];
    const price = record['bid' + seat];
    const percent = Math.round(capacity / engine.START_CAPACITY * 100);
    return `<div class="seat ${left ? 'a' : 'b'}">
      <div class="seat-name">${escape(record['seat' + seat])}<span class="tag">seat ${label}</span></div>
      <div class="seat-bid ${price == null ? 'pass' : ''}">${bid(price)}</div>
      <small>bid · score ${escape(score)}</small>
      <div class="bar ${left ? '' : 'gold'}"><i style="width:${Math.max(0, Math.min(100, percent))}%"></i></div>
      <p>capacity <b>${escape(capacity)}</b> / ${engine.START_CAPACITY}</p>
    </div>`;
  }

  function historyRow(record) {
    return `<tr>
      <td>${escape(record.orderIndex + 1)}</td><td>${escape(record.leg)}</td>
      <td>${escape(record.order.units)}u / ${escape(record.order.ceiling)}p</td>
      <td class="mono">${escape(record.seat1)} ${bid(record.bid1)} · ${escape(record.seat2)} ${bid(record.bid2)}</td>
      <td class="winner">${escape(record.winner || 'none')}</td>
      <td>${escape(record.score1After)} · ${escape(record.score2After)}</td>
    </tr>`;
  }

  function renderArena() {
    const { log, index } = arena;
    // The extra step after the final record shows the result and last order.
    const finished = index === log.records.length;
    const position = Math.min(index + 1, log.records.length);
    const record = log.records[position - 1];
    const { order, winner, leg } = record;
    const title = finished ? 'Duel complete · ' + log.outcome
      : `Order ${position} of ${log.records.length} · leg ${leg} · ${order.units} capacity units`;
    byId('arena-board').innerHTML = `
      ${heading(log, title, finished ? 'final' : 'live trace')}
      ${summary(log, position)}
      <div class="duel-board">
        ${seatCard(record, 'A')}
        <div class="center-order">
          <div class="order-number">${finished ? 'final result' : 'order ' + position}</div>
          <div class="order-units">${escape(order.units)}</div>capacity units
          <p>price ceiling <b>${escape(order.ceiling)}</b> · cost ${order.units * engine.COST_PER_UNIT}</p>
          <div class="winner-line">${winner ? 'Winner · ' + escape(winner) : 'No winner'}</div>
        </div>
        ${seatCard(record, 'B')}
      </div>`;
    byId('history').innerHTML = log.records.slice(Math.max(0, position - 9), position).map(historyRow).join('');
  }

  function pause() {
    clearInterval(timer);
    timer = null;
  }

  function loadArena(log) {
    pause();
    arena.log = log;
    arena.index = 0;
    renderArena();
  }

  function stepArena(direction) {
    arena.index = Math.max(0, Math.min(arena.log.records.length, arena.index + direction));
    if (arena.index === arena.log.records.length) pause();
    renderArena();
  }

  function play() {
    pause();
    timer = setInterval(() => stepArena(1), 640);
  }

  function replayRow(record, seat) {
    const valid = record['valid' + seat];
    return `<tr><th>Seat ${seat}</th><td>${escape(record['seat' + seat])}</td>
      <td class="mono">${bid(record['bid' + seat])}</td>
      <td class="${valid ? 'winner' : 'loss'}">${escape(record['reason' + seat])}</td></tr>`;
  }

  function stepReplay(direction) {
    const { log } = replay;
    if (!log) return;
    replay.index = Math.max(0, Math.min(log.records.length - 1, replay.index + direction));
    const record = log.records[replay.index];
    const { order, winner, earned, leg, orderIndex } = record;
    const title = `Order ${orderIndex + 1} · leg ${leg}`;
    byId('replay-card').innerHTML = `
      ${heading(log, title, 'replay')}
      <div class="center-order">
        <div class="order-number">delivery order ${orderIndex + 1}</div>
        <div class="order-units">${order.units}</div>
        units · ceiling ${order.ceiling} · cost ${order.units * engine.COST_PER_UNIT}
      </div>
      <table><tbody>${replayRow(record, 1)}${replayRow(record, 2)}</tbody></table>
      <div class="winner-line">${winner ? `Winner · ${escape(winner)} · earns ${earned}` : 'No winner on this order'}</div>`;
    byId('replay-explain').innerHTML = `<b>${escape(record.why)}</b>
      <p>Seat 1 has fixed priority when both valid integer bids match.
      Capacity after this order is ${record.capacity1After} for seat 1 and ${record.capacity2After} for seat 2.</p>`;
    byId('replay-summary').innerHTML = summary(log, replay.index + 1, true);
  }

  function renderLeaderboard() {
    const { table } = engine.leaderboard('LEAGUE');
    byId('standings').innerHTML = table.map((row, index) => `
      <tr><td>${index + 1}</td><td><b>${escape(row.bot)}</b></td>
        <td class="winner">${row.wins}</td><td class="draw">${row.draws}</td><td class="loss">${row.losses}</td>
        <td><b>${row.points}</b></td><td>${row.averageScore}</td><td>${row.matches}</td>
      </tr>`).join('');
  }

  function changedOrder(item) {
    return `<div><b>Order ${item.order}</b>, leg ${item.leg} · ${escape(item.v1Winner)} → ${escape(item.v2Winner)}<br>
      <span class="mono">${item.v1Bids.map(bid).join(' / ')} → ${item.v2Bids.map(bid).join(' / ')}</span></div>`;
  }

  function renderComparison() {
    byId('compare-results').innerHTML = engine.compareVersions().map(row => {
      const positive = row.delta >= 0;
      const delta = `<span class="${positive ? 'winner' : 'loss'}">${positive ? '+' : ''}${row.delta}</span>`;
      return `<div class="card">
        <div class="label">Opponent</div><h2>${escape(row.opponent)}</h2>
        <p>Seed <span class="mono">${escape(row.seed)}</span></p>
        <div class="metric-strip">
          ${metric('v1 score', row.v1Score)}${metric('v2 score', row.v2Score)}
          ${metric('delta', delta)}${metric('changed orders', row.changedOrders.length)}
        </div>
        <p>v1 ${badge(row.v1Outcome)} · v2 ${badge(row.v2Outcome)}</p>
        <div class="changed-list">${row.changedOrders.map(changedOrder).join('') || 'No winner decisions changed.'}</div>
      </div>`;
    }).join('');
  }

  const descriptions = {
    Sprint: 'Bids one point above cost on every feasible order.',
    Marge: 'Targets 62% of the available margin.',
    'Taktik v1': 'Raises bids when capacity runs low and relaxes for the last eight orders.',
    'Taktik v2': 'Raises bids when accepting an order would dip into its reserve.',
    'Zufall-fix': 'Uses the seed, bot name, order ID and both capacities to pick a repeatable margin.',
  };

  function exportLog() {
    const payload = JSON.stringify(arena.log, null, 2);
    byId('log-io').value = payload;
    const status = byId('import-status');
    try {
      const link = document.createElement('a');
      const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
      link.href = url;
      link.download = `botarena-${arena.log.seed}.json`;
      setTimeout(() => URL.revokeObjectURL(url), 0);
      link.click();
      status.textContent = 'Exported current duel log to the text area and requested a JSON download.';
    } catch {
      status.textContent = 'Download unavailable. Copy the JSON from the text area.';
    }
  }

  function importLog() {
    const status = byId('import-status');
    try {
      const log = JSON.parse(byId('log-io').value);
      if (!log?.hash || !log.totals || !Array.isArray(log.records) || !log.records.length ||
          !log.records.every(record => record?.order && Number.isFinite(record.order.units))) {
        throw new Error('not a BotArena duel log');
      }
      loadArena(log);
      status.textContent = `Imported ${log.records.length} records · hash ${log.hash}`;
    } catch (error) {
      status.textContent = 'Import failed: ' + error.message;
    }
  }

  const navigation = document.querySelectorAll('nav button');
  function showView(view) {
    pause();
    navigation.forEach(button => button.classList.toggle('active', button.dataset.view === view));
    document.querySelectorAll('.view').forEach(section => section.classList.toggle('active', section.id === 'view-' + view));
    const { title, subtitle } = byId('view-' + view).dataset;
    byId('page-title').textContent = title;
    byId('page-subtitle').textContent = subtitle;
    if (view === 'leaderboard') renderLeaderboard();
    if (view === 'compare') renderComparison();
  }

  function onClick(id, handler) {
    byId(id).addEventListener('click', handler);
  }

  for (const view of ['arena', 'replay']) {
    for (const side of ['a', 'b']) {
      const select = byId(view + '-' + side);
      names.forEach(name => select.add(new Option(name, name)));
      select.value = side === 'a' ? 'Taktik v2' : 'Marge';
    }
  }
  byId('bot-cards').innerHTML = names.map(name =>
    `<div><b>${escape(name)}</b><p>${escape(descriptions[name])}</p></div>`).join('');
  navigation.forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
  onClick('new-duel', () => loadArena(selectedDuel('arena')));
  onClick('arena-play', play);
  onClick('arena-pause', pause);
  onClick('arena-back', () => { pause(); stepArena(-1); });
  onClick('arena-forward', () => { pause(); stepArena(1); });
  onClick('load-replay', () => {
    replay.log = selectedDuel('replay');
    replay.index = 0;
    stepReplay(0);
  });
  onClick('replay-forward', () => stepReplay(1));
  onClick('replay-back', () => stepReplay(-1));
  onClick('refresh-league', renderLeaderboard);
  onClick('run-compare', renderComparison);
  onClick('export-log', exportLog);
  onClick('import-log', importLog);
  showView('arena');
  loadArena(selectedDuel('arena'));
})();

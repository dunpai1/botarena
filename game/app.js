(() => {
  const E = window.BotArenaEngine
  const $ = selector => document.querySelector(selector)
  const main = $('main')
  const pages = ['Arena','Replay','Leaderboard','Version comparison','Developer']
  let duel = E.runDuel('Taktik v1','Marge','Atlas'), index = 0, timer
  const tag = j => j === null ? 'Unclaimed' : 'AB'[j] + ' · ' + duel.names[j]
  const options = E.getBotNames().map(n => '<option>'+n+'</option>').join('')
  function explain(r) {
    const w = r.winner
    function reason(j) {
      if (r.capacity[j] < r.order.units) return tag(j)+' lacks capacity'
      if (r.order.ceiling <= r.order.units * E.COST_PER_UNIT) return 'No profitable bid fits the ceiling'
      return tag(j)+(r.bids[j] === null ? ' passed' : ' submitted an invalid bid')
    }
    if (w === null) return 'Unclaimed. '+[...new Set([reason(0),reason(1)])].join('. ')+'.'
    const why = !r.valid[1-w] ? reason(1-w) :
      r.bids[0] === r.bids[1] ? 'Equal bids go to seat 1' : 'Lowest valid bid'
    return tag(w)+' wins +'+r.profit+' points. '+why+'.'
  }
  function draw() {
    const r = duel.records[index], o = r.order
    $('#status').textContent = 'SEED '+duel.seed+'  /  HASH '+duel.hash
    $('#frame').innerHTML =
      '<section class="track row"><div><small>LEG '+r.leg+' / 2</small><b>Order '+o.id+' / 30</b></div>'+
      '<div><small>LOAD</small><b>'+o.units+' units</b></div><div><small>COST</small><b>'+o.units*3+' pts</b></div>'+
      '<div><small>CEILING</small><b>'+o.ceiling+' pts</b></div></section>'+
      '<div class="players">'+duel.names.map((name,j) =>
        '<article><small>SEAT '+(j===r.first?'1 · TIE PRIORITY':'2')+'</small><h2>'+tag(j)+'</h2>'+
        '<div class="row"><div><small>SCORE</small><br><b>'+r.scores[j]+'</b></div>'+
        '<div><small>BID</small><h2>'+(r.bids[j] ?? 'Pass')+'</h2></div></div>'+
        '<meter max="24" value="'+r.capacity[j]+'"></meter><small>'+r.capacity[j]+' / 24 CAPACITY</small></article>'
      ).join('')+'</div><p>'+explain(r)+'</p>'
    $('#result').textContent = index === 59 ?
      (duel.winner === null ? 'Draw' : tag(duel.winner)+' wins the duel') : ''
    $('#step').value = index
    $('#count').textContent = (index+1)+' / 60'
    $('#prev').disabled = !index
    $('#next').disabled = index === 59
    if (index === 59) pause()
  }
  function pause() {
    clearInterval(timer)
    timer = null
    if ($('#play')) $('#play').textContent = '▶ Play'
  }
  function play() {
    if (timer) return pause()
    if (index === 59) { index = 0; draw() }
    $('#play').textContent = 'Ⅱ Pause'
    timer = setInterval(() => { index++; draw() }, 1200)
  }
  function arena(live) {
    main.innerHTML = '<div class="row"><h1>'+(live?'Live duel':'Replay')+'</h1><span class="meta" id="status"></span></div>'+
      '<form><label>BOT A<select>'+options+'</select></label><label>BOT B<select>'+options+'</select></label>'+
      '<label>SEED<input id="seed"></label><button class="primary">'+(live?'Start duel':'Load replay')+'</button></form>'+
      '<div id="frame"></div><b class="green" id="result"></b>'+
      '<div class="controls"><button id="prev" aria-label="Previous order">←</button><button id="play">▶ Play</button>'+
      '<button id="next" aria-label="Next order">→</button><input type="range" aria-label="Record" min="0" max="59" id="step"><small id="count"></small></div>'
    const picks = document.querySelectorAll('select')
    picks.forEach((el,j) => el.value = duel.names[j])
    $('#seed').value = duel.seed
    $('form').onsubmit = event => {
      event.preventDefault()
      pause()
      duel = E.runDuel(picks[0].value,picks[1].value,$('#seed').value)
      index = 0
      draw()
      if (live) play()
    }
    function seek(i) { pause(); index = i; draw() }
    $('#prev').onclick = () => seek(index-1)
    $('#next').onclick = () => seek(index+1)
    $('#step').oninput = event => seek(Number(event.target.value))
    $('#play').onclick = play
    draw()
  }
  function league() {
    main.innerHTML = '<h1>Leaderboard</h1><p id="league"></p><section><table><thead><tr>'+
      ['Bot','Matches','Wins','Draws','Losses','Avg score','Points'].map(h=>'<th>'+h+'</th>').join('')+
      '</tr></thead><tbody>'+E.leaderboard(duel.seed).map(r=>'<tr>'+
        [r.name,r.matches,r.wins,r.draws,r.losses,r.average.toFixed(2),r.points].map(v=>'<td>'+v+'</td>').join('')+
        '</tr>').join('')+'</tbody></table></section><small>Two legs per match · Win 3 / Draw 1 / Loss 0 · Ties ranked by average score</small>'
    $('#league').textContent = 'Round robin · Arena seed “'+duel.seed+'”'
  }
  function comparison() {
    main.innerHTML = '<h1>Version comparison</h1><p>Taktik v1 → v2 · Expand a match to inspect winner changes.</p>'+
      E.compareVersions().map(r=>{
        const labels = ['Taktik',r.opponent]
        return '<details><summary>'+r.seed+' vs '+r.opponent+' · '+r.v1+' → '+r.v2+
          ' pts <b class="green">Δ '+(r.delta>0?'+':'')+r.delta+'</b> · '+r.changes.length+' changed</summary>'+
          r.changes.map(c=>'<p>Leg '+c.leg+' / Order '+c.id+' · '+(labels[c.before]??'Unclaimed')+
            ' → '+(labels[c.after]??'Unclaimed')+'</p>').join('')+'</details>'
      }).join('')
  }
  function developer() {
    main.innerHTML = '<h1>Developer</h1><section><h2>Bot interface</h2>'+
      '<p>Return an integer above cost and within the ceiling, or null to pass. Both bots see the pre-order state.</p>'+
      '<pre>function bid({ order: { id, units, ceiling }, capacity, opponentCapacity,\n  ordersLeft, score, opponentScore, seed, orderIndex, botName }) {\n  const price = 3 * units + 1\n  return capacity >= units && price <= ceiling ? price : null\n}</pre>'+
      '<p>Sprint bids cost + 1. Marge targets 62% of available margin. Taktik v1 adjusts to remaining capacity. Taktik v2 reserves space by passing on low returns. Zufall-fix hashes the seeded state to choose a margin.</p></section>'+
      '<h2>Full duel JSON</h2><textarea aria-label="Duel JSON" spellcheck="false"></textarea>'+
      '<div class="controls"><button id="restore">Export current</button><button id="download">Download JSON</button>'+
      '<button class="primary" id="load">Import to replay</button><span role="alert"></span></div>'
    const box = $('textarea')
    const json = JSON.stringify(duel,null,2)
    box.value = json
    $('#restore').onclick = () => box.value = json
    $('#download').onclick = () => {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([json],{type:'application/json'}))
      link.download = 'duel-'+duel.hash+'.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),1000)
    }
    $('#load').onclick = () => {
      try {
        const data = JSON.parse(box.value)
        const expected = E.runDuel(data.names[0],data.names[1],data.seed)
        if (JSON.stringify(expected) !== JSON.stringify(data)) throw new Error()
        duel = expected
        index = 0
        show(1)
      } catch {
        $('[role=alert]').textContent = 'Invalid log. Paste a complete, unchanged BotArena export.'
      }
    }
  }
  function show(i) {
    pause()
    document.querySelectorAll('nav button').forEach((el,j)=>el.setAttribute('aria-current',i===j))
    ;[()=>arena(true),()=>arena(false),league,comparison,developer][i]()
  }
  pages.forEach((name,i)=>{
    const button = document.createElement('button')
    button.textContent = name
    button.onclick = () => show(i)
    $('nav').append(button)
  })
  show(0)
})()

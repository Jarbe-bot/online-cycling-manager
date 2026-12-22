// ---------- draft ----------
function renderDraft() {
  const d = G.draft, pack = humanPack(G), mine = d.rosters[G.human];
  const myTurn = ONLINE.state.game.turn === G.human;
  const sorted = pack.slice().sort((a, b) => SORT === 'spec' ? b.spec - a.spec : b.pct[SORT] - a.pct[SORT]);
  let h = draftTurnHtml();
  const ord = bandOrder(d), myPos = ord.indexOf(G.human) + 1;
  let info = `Ronde ${d.round + 1}: renners van gelijke sterkte. Jij kiest als <b>${myPos}e van ${d.n}</b>.`;
  if (d.round) {
    const rk = d.n - [...ord].indexOf(G.human); // de volgorde is de sterkte bij de start van de ronde: zwakste eerst
    info += ` Bij de start van deze ronde was jouw ploeg de <b>${rk}e sterkste van ${d.n}</b>. Verwachtingsfactor als de draft nu stopte: <b>${fx(factorPreview(d, G.human))}</b>.`;
  }
  const taken = d.log.filter(x => x.round === d.round);
  h += draftOrderHtml();
  h += `<div class="card"><h2>${myTurn ? 'Kies je renner' : 'Beschikbare renners'} <span class="mut">pick ${d.pick + 1} van ${d.per}</span></h2><div class="mut mb8">${info}</div>
    <div class="row between mb12"><span class="mut">${G.scale === 'co' ? 'Scores 20–100 van CyclingOracle: uitslagen van de laatste drie seizoenen.' : 'Scores 0–99: beter dan zoveel procent van het peloton.'} 🤝 = ploegmaat van iemand in je ploeg (helpt ${Math.round(G.cfg.chem * 100)}% beter als knecht).<br>${statLegend()}</span><label class="mut row">Sorteer <select id="sort"><option value="spec">algemene waarde</option>${STATS.map(s => `<option value="${s[0]}"${SORT === s[0] ? ' selected' : ''}>${s[1]}</option>`).join('')}</select></label></div><div class="packs">`;
  sorted.forEach(r => {
    const mates = mine.filter(m => m.realTeam && m.realTeam === r.realTeam);
    h += `<div class="rider cat-${r.cat}${mates.length ? ' chem' : ''}${myTurn ? '' : ' locked'}" data-pick="${r.id}"><span class="pickcta">Kies →</span><b>${esc(r.name)}</b><div class="mut">${CATN[r.cat]} · ${esc(r.realTeam || '')}${r.age ? ' · ' + r.age + ' jaar' : ''}</div>${mates.length ? `<div class="chem-note">🤝 Ploegchemie met ${mates.map(m => esc(m.name)).join(', ')}</div>` : ''}<div class="small mt4">Sterk in: ${strongIn(r)}</div>${statBlock(r)}</div>`;
  });
  h += '</div></div>';
  h += `<div class="card"><h2>Jouw ploeg <span class="mut">${mine.length} van ${d.per}</span></h2>` + (mine.length ? '<div class="scroll"><table><tr><th>Renner</th><th>Type</th><th>Echte ploeg</th>' + STATS.map(s => `<th class="n">${STAT_SHORT[s[0]]}</th>`).join('') + '</tr>' + mine.map(r => `<tr><td><b>${esc(r.name)}</b></td><td class="mut">${CATN[r.cat]}</td><td class="mut">${esc(r.realTeam || '')}${mine.some(m => m !== r && m.realTeam && m.realTeam === r.realTeam) ? ' 🤝' : ''}</td>` + STATS.map(s => `<td class="n">${r.pct[s[0]]}</td>`).join('') + '</tr>').join('') + '</table></div>' : '<div class="mut">Nog niemand gekozen.</div>') + '</div>';
  h += courseHtml(G.course, false);
  paint(h, 'draft');
  $('sort').onchange = e => { SORT = e.target.value; renderDraft(); };
  document.querySelectorAll('[data-pick]').forEach(el => {
    if (!myTurn) return;
    el.onclick = async () => {
      const r = pack.find(x => x.id === +el.dataset.pick), mates = mine.filter(m => m.realTeam && m.realTeam === r.realTeam);
      const ok = await askDialog({ eyebrow: `Pick ${d.pick + 1} van ${d.per}`, title: esc(r.name), body: `<div class="mut">${CATN[r.cat]} · ${esc(r.realTeam || '')}</div>${mates.length ? `<div class="chem-note">🤝 Ploegchemie met ${mates.map(m => esc(m.name)).join(', ')}</div>` : ''}${statBlock(r)}`, ok: 'Kiezen', cancel: 'Nog even kijken' });
      if (!ok) return;
      el.classList.add('locked');
      try { await api('pick', { id: ONLINE.compId, riderId: r.id }); toast(r.name + ' rijdt voor jou'); openComp(ONLINE.compId); } catch (e) { await notify(e.message); openComp(ONLINE.compId); }
    };
  });
  tickClock();
}
// wie is er aan de beurt in de draft, en hoe lang nog
function draftTurnHtml() {
  const s = ONLINE.state, turn = s.game.turn, p = s.players.find(x => x.team === turn);
  const mine = turn === G.human;
  const who = mine ? '<span class="turn-me">Jij bent aan de beurt</span>' : p ? `<b>${esc(p.name)}</b> is aan het kiezen` : 'Een AI-ploeg kiest';
  const last = (G.draft.log || []).slice().reverse().find(x => s.players.some(q => q.team === x.team));
  const lastTxt = last ? `Laatste pick van een speler: ${esc(s.players.find(q => q.team === last.team).name)} koos ${esc(RIDER_NAME(last.id))}.` : '';
  return `<div class="racebar"><div class="no"><small>Draft</small><b>${G.draft.round + 1}</b></div><div class="mid"><div class="title"><h1>${who}</h1></div><div class="meta">Ronde ${G.draft.round + 1} van ${G.draft.per}. ${lastTxt} Wie niet op tijd kiest, laat zijn assistent kiezen.</div></div>${s.comp.deadline ? `<div class="act"><div class="clock"><small>Tijd om te kiezen</small><span class="cd">${fmtLeft(new Date(s.comp.deadline) - Date.now())}</span></div></div>` : ''}</div><div class="mb12"></div>`;
}

// de kiesvolgorde van deze ronde: de zwakste ploeg bij de start van de ronde kiest eerst
const draftTeamName = i => esc((G.names && G.names[i]) || (AI_TEAMS[i % 20] || {}).name || 'Ploeg ' + (i + 1));
const draftTeamKit = i => { const c = (G.colors && G.colors[i]) || [], a = AI_TEAMS[i % 20] || {}; return jerseySvg(c[0] || a.color || '#64748b', c[1] || a.color2 || '#fff'); };
function draftOrderHtml() {
  const d = G.draft, ord = bandOrder(d), turn = ONLINE.state.game.turn;
  const done = new Set(d.log.filter(x => x.round === d.round).map(x => x.team));
  const picked = Object.fromEntries(d.log.filter(x => x.round === d.round).map(x => [x.team, x.id]));
  // sterkte bij de start van de ronde: zonder de renner die deze ronde al gekozen is
  const startStr = t => teamStrength(d.rosters[t].filter(r => r.id !== picked[t]), G.cw);
  const str = ord.map(startStr), hi = Math.max(...str, 0.01);
  const why = d.round ? `Wie bij de start van deze ronde de zwakste ploeg had, kiest eerst. Ploegsterkte = je beste renners, gewogen naar wat dit parcours vraagt.` : 'In de eerste ronde is de volgorde geloot.';
  return `<div class="card"><h2>Kiesvolgorde <span class="mut">ronde ${d.round + 1}</span></h2><div class="mut mb10">${why}</div><div class="order">${ord.map((t, i) => `<div class="o${done.has(t) ? ' done' : ''}${t === turn ? ' now' : ''}${t === G.human ? ' me' : ''}" title="${picked[t] ? 'koos ' + esc(RIDER_NAME(picked[t])) : ''}"><span class="n">${i + 1}</span>${draftTeamKit(t)}<span class="nm">${draftTeamName(t)}${picked[t] ? ` <span class="mut">· ${esc(shortName(RIDER_NAME(picked[t])))}</span>` : ''}</span>${d.round ? `<span class="str"><div style="width:${(str[i] / hi * 100).toFixed(0)}%"></div></span>` : '<span></span>'}</div>`).join('')}</div></div>`;
}

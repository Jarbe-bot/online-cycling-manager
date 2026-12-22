// ---------- draft ----------
function renderDraft() {
  const d = G.draft, pack = humanPack(G), mine = d.rosters[G.human];
  const myTurn = ONLINE.state.game.turn === G.human;
  const sorted = pack.slice().sort((a, b) => SORT === 'spec' ? b.spec - a.spec : b.pct[SORT] - a.pct[SORT]);
  let h = draftTurnHtml();
  let info = `Ronde ${d.round + 1}: renners van gelijke sterkte. Jij kiest als <b>${bandOrder(d).indexOf(G.human) + 1}e van ${d.n}</b>${d.round ? ' (wie tot nu toe de zwakste ploeg heeft, kiest eerst)' : ' (volgorde geloot)'}.`;
  if (d.round) {
    const v = d.order.map(t => [t, teamStrength(d.rosters[t], G.cw)]).sort((a, b) => b[1] - a[1]), rk = v.findIndex(x => x[0] === G.human) + 1;
    info += ` Jouw ploeg staat <b>${rk}e van ${d.n}</b> in ploegsterkte. Verwachtingsfactor als de draft nu stopte: <b>${fx(factorPreview(d, G.human))}</b>.${rk <= 3 ? ' Wie bovenaan staat, kiest als laatste: dat is de prijs van een sterke ploeg.' : ''}`;
  }
  const taken = d.log.filter(x => x.round === d.round);
  h += `<div class="card"><h2>${myTurn ? 'Kies je renner' : 'Beschikbare renners'} <span class="mut">pick ${d.pick + 1} van ${d.per}</span></h2><div class="mut mb8">${info}</div>${taken.length ? `<div class="mut mb8">Al gekozen deze ronde: ${taken.map(x => esc(RIDER_NAME(x.id))).join(', ')}</div>` : ''}
    <div class="row between mb12"><span class="mut">Scores 0–99: beter dan zoveel procent van het peloton. 🤝 = ploegmaat van iemand in je ploeg (helpt ${Math.round(G.cfg.chem * 100)}% beter als knecht).</span><label class="mut row">Sorteer <select id="sort"><option value="spec">algemene waarde</option>${STATS.map(s => `<option value="${s[0]}"${SORT === s[0] ? ' selected' : ''}>${s[1]}</option>`).join('')}</select></label></div><div class="packs">`;
  sorted.forEach(r => {
    const mates = mine.filter(m => m.realTeam && m.realTeam === r.realTeam);
    h += `<div class="rider cat-${r.cat}${mates.length ? ' chem' : ''}${myTurn ? '' : ' locked'}" data-pick="${r.id}"><span class="pickcta">Kies →</span><b>${esc(r.name)}</b><div class="mut">${CATN[r.cat]} · ${esc(r.realTeam || '')}</div>${mates.length ? `<div class="chem-note">🤝 Ploegchemie met ${mates.map(m => esc(m.name)).join(', ')}</div>` : ''}<div class="small mt4">Sterk in: ${strongIn(r)}</div>${statBlock(r)}</div>`;
  });
  h += '</div></div>';
  h += `<div class="card"><h2>Jouw ploeg <span class="mut">${mine.length} van ${d.per}</span></h2>` + (mine.length ? '<div class="scroll"><table><tr><th>Renner</th><th>Type</th><th>Echte ploeg</th>' + STATS.map(s => `<th class="n">${STAT_SHORT[s[0]]}</th>`).join('') + '</tr>' + mine.map(r => `<tr><td><b>${esc(r.name)}</b></td><td class="mut">${CATN[r.cat]}</td><td class="mut">${esc(r.realTeam || '')}${mine.some(m => m !== r && m.realTeam && m.realTeam === r.realTeam) ? ' 🤝' : ''}</td>` + STATS.map(s => `<td class="n">${r.pct[s[0]]}</td>`).join('') + '</tr>').join('') + '</table></div>' : '<div class="mut">Nog niemand gekozen.</div>') + '</div>';
  h += courseHtml(G.course, false);
  paint(h, 'draft');
  $('sort').onchange = e => { SORT = e.target.value; renderDraft(); };
  document.querySelectorAll('[data-pick]').forEach(el => {
    if (!myTurn) return;
    el.onclick = async () => {
      if (!confirm('Kies ' + RIDER_NAME(+el.dataset.pick) + '?')) return;
      el.classList.add('locked');
      try { await api('pick', { id: ONLINE.compId, riderId: +el.dataset.pick }); openComp(ONLINE.compId); } catch (e) { alert(e.message); openComp(ONLINE.compId); }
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

// ---------- draft ----------
function renderDraft() {
  if (G.draft.mode === 'shuffle') return renderSetDraft();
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
      try { const res = await api('pick', { id: ONLINE.compId, riderId: r.id }); toast(r.name + ' rijdt voor jou'); openComp(ONLINE.compId, false, res && res.state); } catch (e) { await notify(e.message); openComp(ONLINE.compId); }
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

// ---------- v6: draft met sets ----------
// iedereen kiest tegelijk één renner uit de set die voor hem ligt; daarna gaan de sets naar een andere ploeg
const SET_SORT = { type: ['Type', (a, b) => CATS.indexOf(a.cat) - CATS.indexOf(b.cat) || a.name.localeCompare(b.name)] };
let SETSORT = 'type', LAST_DEAL = null, LAST_ROSTER = null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function renderSetDraft() {
  const d = G.draft, s = ONLINE.state, set = d.set || [], mine = d.rosters[G.human] || [], choice = d.myChoice;
  const open = (s.game.waiting || []).includes(G.human);
  const sorter = SETSORT === 'type' ? SET_SORT.type[1] : (a, b) => b.pct[SETSORT] - a.pct[SETSORT];
  const sorted = set.slice().sort(sorter);
  // animaties: nieuwe set = kaarten worden gedeeld; nieuwe renner in je ploeg = rij licht op
  const dealKey = ONLINE.compId + ':' + d.round, deal = LAST_DEAL !== dealKey; LAST_DEAL = dealKey;
  const rosterKey = ONLINE.compId + ':' + mine.length, newRow = LAST_ROSTER && LAST_ROSTER !== rosterKey && mine.length > 0; LAST_ROSTER = rosterKey;
  let h = setBarHtml();
  h += `<div class="card"><h2>${open ? 'Kies je renner' : 'Jouw keuze staat'} <span class="mut">ronde ${d.round + 1} van ${d.per}</span></h2>
    <div class="mut mb8">${d.round === 0 ? 'Dit is jouw set. Je kiest één renner; de rest gaat naar een andere ploeg.' : 'Deze set kreeg je van een andere ploeg: daar is al gekozen.'} Na elke ronde krijgt de zwakste ploeg de sterkste overgebleven set.</div>
    <div class="row between mb12"><span class="mut">${G.scale === 'co' ? 'Scores 20–100 van CyclingOracle.' : 'Scores 0–99.'} 🤝 = ploegmaat van iemand in je ploeg (helpt ${Math.round(G.cfg.chem * 100)}% beter als knecht).<br>${statLegend()}</span><label class="mut row">Sorteer <select id="sort"><option value="type">type</option>${STATS.map(x => `<option value="${x[0]}"${SETSORT === x[0] ? ' selected' : ''}>${x[1]}</option>`).join('')}</select></label></div><div class="packs setpacks${deal ? ' deal' : ''}${choice ? ' decided' : ''}">`;
  sorted.forEach((r, i) => {
    const mates = mine.filter(m => m.realTeam && m.realTeam === r.realTeam), me = choice === r.id;
    h += `<div class="rider cat-${r.cat}${mates.length ? ' chem' : ''}${open ? '' : ' locked'}${me ? ' chosen' : ''}" style="--i:${i}" data-pick="${r.id}"><i class="shine"></i>${me ? '<span class="stamp">✓ Gekozen</span>' : ''}<span class="pickcta">Kies →</span><b>${esc(r.name)}</b><div class="mut">${CATN[r.cat]} · ${esc(r.realTeam || '')}${r.age ? ' · ' + r.age + ' jaar' : ''}</div>${mates.length ? `<div class="chem-note">🤝 Ploegchemie met ${mates.map(m => esc(m.name)).join(', ')}</div>` : ''}<div class="small mt4">Sterk in: ${strongIn(r)}</div>${statBlock(r)}</div>`;
  });
  h += '</div></div>';
  if (d.round > 0) h += lastRoundHtml();
  h += `<div class="card"><h2>Jouw ploeg <span class="mut">${mine.length} van ${d.per}</span></h2>` + (mine.length ? '<div class="scroll"><table><tr><th>Renner</th><th>Type</th><th>Echte ploeg</th>' + STATS.map(x => `<th class="n">${STAT_SHORT[x[0]]}</th>`).join('') + '</tr>' + mine.map((r, i) => `<tr${newRow && i === mine.length - 1 ? ' class="newrow"' : ''}><td><b>${esc(r.name)}</b></td><td class="mut">${CATN[r.cat]}</td><td class="mut">${esc(r.realTeam || '')}${mine.some(m => m !== r && m.realTeam && m.realTeam === r.realTeam) ? ' 🤝' : ''}</td>` + STATS.map(x => `<td class="n">${r.pct[x[0]]}</td>`).join('') + '</tr>').join('') + '</table></div>' : '<div class="mut">Nog niemand gekozen.</div>') + '</div>';
  h += courseHtml(G.course, false);
  paint(h, 'draft');
  $('sort').onchange = e => { SETSORT = e.target.value; LAST_DEAL = null; renderSetDraft(); };
  // hover: de kaart kantelt licht mee met de muis, met een glans waar de muis staat
  if (open && matchMedia('(hover: hover)').matches) document.querySelectorAll('.setpacks .rider').forEach(el => {
    el.onmousemove = e => { const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height; el.style.setProperty('--rx', ((0.5 - y) * 7).toFixed(2) + 'deg'); el.style.setProperty('--ry', ((x - 0.5) * 9).toFixed(2) + 'deg'); el.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--my', (y * 100).toFixed(1) + '%'); };
    el.onmouseleave = () => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); };
  });
  document.querySelectorAll('[data-pick]').forEach(el => {
    if (!open) return;
    el.onclick = async () => {
      const r = set.find(x => x.id === +el.dataset.pick), mates = mine.filter(m => m.realTeam && m.realTeam === r.realTeam);
      const ok = await askDialog({ eyebrow: `Ronde ${d.round + 1} van ${d.per}`, title: esc(r.name), body: `<div class="mut">${CATN[r.cat]} · ${esc(r.realTeam || '')}</div>${mates.length ? `<div class="chem-note">🤝 Ploegchemie met ${mates.map(m => esc(m.name)).join(', ')}</div>` : ''}${statBlock(r)}<div class="help mt8">Je keuze ligt vast. De anderen zien ze pas als de ronde voorbij is.</div>`, ok: 'Kiezen', cancel: 'Nog even kijken' });
      if (!ok) return;
      // keuze: de kaart licht op en schuift naar je ploeg, de rest valt weg
      const packs = el.closest('.packs'); packs.classList.remove('deal'); packs.classList.add('picking'); el.classList.add('picked-now'); el.style.removeProperty('--rx'); el.style.removeProperty('--ry');
      packs.querySelectorAll('.rider').forEach(x => { x.classList.add('locked'); x.onmousemove = null; });
      try { const [res] = await Promise.all([api('pick', { id: ONLINE.compId, riderId: r.id }), sleep(650)]); toast(r.name + ' rijdt voor jou'); openComp(ONLINE.compId, false, res && res.state); } catch (e) { packs.classList.remove('picking'); el.classList.remove('picked-now'); await notify(e.message); openComp(ONLINE.compId); }
    };
  });
  tickClock();
}
// bovenaan: wie moet er nog kiezen, en hoe lang nog
function setBarHtml() {
  const s = ONLINE.state, d = G.draft, w = (s.game.waiting || []).filter(t => t !== G.human), mine = (s.game.waiting || []).includes(G.human);
  const names = w.map(t => (s.players.find(p => p.team === t) || {}).name).filter(Boolean).map(esc);
  const who = mine ? '<span class="turn-me">Kies je renner</span>' : names.length ? `<span class="waitdot"></span>Wachten op ${names.length > 1 ? names.slice(0, -1).join(', ') + ' en ' + names[names.length - 1] : names[0]}` : 'De ronde wordt verwerkt';
  return `<div class="racebar"><div class="no"><small>Draft</small><b>${d.round + 1}</b></div><div class="mid"><div class="title"><h1>${who}</h1></div><div class="meta">Ronde ${d.round + 1} van ${d.per}. Iedereen kiest tegelijk; de ronde loopt af als iedereen gekozen heeft. Wie niet op tijd kiest, laat zijn assistent kiezen.</div></div>${s.comp.deadline ? `<div class="act"><div class="clock"><small>Tijd om te kiezen</small><span class="cd">${fmtLeft(new Date(s.comp.deadline) - Date.now())}</span></div></div>` : ''}</div><div class="mb12"></div>`;
}
// wat iedereen vorige ronde koos (spelers eerst)
function lastRoundHtml() {
  const d = G.draft, r = d.round - 1, s = ONLINE.state;
  const human = t => s.players.some(p => p.team === t);
  const rows = d.log.filter(x => x.round === r).sort((a, b) => (human(b.team) - human(a.team)) || (a.team === G.human ? -1 : b.team === G.human ? 1 : 0) || a.team - b.team);
  return `<div class="card"><h2>Gekozen in ronde ${r + 1}</h2><div class="picked">${rows.map(x => { const rd = G.riders.find(q => q.id === x.id) || {}; return `<div class="${x.team === G.human ? 'me' : ''}">${draftTeamKit(x.team)}<span class="tm">${draftTeamName(x.team)}</span><b>${esc(RIDER_NAME(x.id))}</b><span class="mut">${rd.cat ? CATN[rd.cat] : ''}</span></div>`; }).join('')}</div></div>`;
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

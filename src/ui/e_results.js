// ---------- uitslag, klassementen, einde ----------
function stageResultHtml(s) {
  const name = id => esc(G.byId[id].name), mine = id => G.byId[id].teamIdx === G.human;
  const gain = s.gain || {}, F = s.full || s.top;
  let h = `<div class="card"><h2>Uitslag etappe ${s.no} <span class="mut">${SUB_NAME[s.sub]}</span></h2>`;
  h += podiumHtml(F.slice(0, 3).map(x => x.id), id => { const x = F.find(y => y.id === id); return x && x.gap ? '+' + fmtT(x.gap) : 'z.t.'; }).replace('class="podium"', 'class="podium compact"');
  const myBest = F.findIndex(x => mine(x.id)), rowP = me().ledger.find(r => r.no === s.no);
  const myPts = rowP ? Object.entries(rowP).filter(([k]) => k !== 'no').reduce((a, [, v]) => a + v, 0) : 0;
  const defs = (s.defend || []).filter(d => mine(d.id)).map(d => d.joined ? `${name(d.id)} sprong mee om de bollentrui te verdedigen (gevaar: ${name(d.threat)})` : d.threat ? `${name(d.id)} raakte niet mee met ${name(d.threat)}` : `${name(d.id)} hoefde niet te verdedigen`);
  h += `<div class="dayline"><div class="fact"><small>Jouw dag</small><b>${myPts} punten</b></div><div class="fact"><small>Beste renner</small><b>${myBest >= 0 ? (myBest + 1) + 'e · ' + name(F[myBest].id) : '–'}</b></div>${s.combat ? `<div class="fact"><small>Strijdlust</small><b>${name(s.combat)}</b></div>` : ''}${defs.length ? `<div class="mut w100">${defs.join('<br>')}</div>` : ''}</div>`;
  if (s.story && s.story.length) h += `<div class="sub-h">Koersverslag</div><div class="report">${s.story.map(x => `<p class="${x.me ? 'me' : ''}">${esc(x.t)}</p>`).join('')}</div>`;
  const sk = RES_SORT, th = (k, l, cls) => `<th class="${cls || ''} sortable" onclick="setResSort('${k}')">${l}${sk === k ? ' ↓' : ''}</th>`;
  // klassement na deze rit: plaats (met wie stijgt of zakt) en achterstand op de gele trui
  const gcPos = {}, gcGap = {}, prevPos = {};
  (s.gcAfter || []).forEach(([id, gap], i) => { gcPos[id] = i + 1; gcGap[id] = gap; });
  const prevLog = G.stages.filter(x => !x.rest && x.no < s.no).pop();
  ((prevLog && prevLog.gcAfter) || []).forEach(([id], i) => prevPos[id] = i + 1);
  const gcCells = id => { const p = gcPos[id]; if (!p) return '<td></td><td></td>'; const q = prevPos[id], mv = q ? q - p : 0; return `<td class="n">${p}${mv > 0 ? ` <span class="up">▲${mv}</span>` : mv < 0 ? ` <span class="down">▼${-mv}</span>` : ''}</td><td class="n">${gcGap[id] ? '+' + fmtT(gcGap[id]) : JERSEY.gc}</td>`; };
  const hasGc = !!s.gcAfter;
  h += '<div class="row between mt12 mb6"><span class="sub-h m0">Uitslag</span><span class="mut">Tik op een kolom om te sorteren</span></div><div class="scroll"><table><tr>' + th('pos', '#') + '<th>Renner</th>' + th('team', 'Ploeg') + '<th>Rol</th>' + th('pos', 'Tijd', 'n') + (hasGc ? th('gc', 'Klass.', 'n') + '<th class="n">Op geel</th>' : '') + th('green', 'Sprint', 'n') + th('kom', 'Berg', 'n') + th('pts', 'Ptn', 'n') + '</tr>';
  const posOf = {}; F.forEach((x, i) => posOf[x.id] = i);
  const rowHtml = (x, k) => { const i = posOf[x.id], g = gain[x.id] || {}, pts = (s.top[i] && s.top[i].id === x.id) ? s.top[i].pts : 0; return `<tr class="${mine(x.id) ? 'me' : ''}${k >= 20 && sk === 'pos' ? ' more hide' : ''}"><td class="pos">${i + 1}</td><td><b>${name(x.id)}</b></td><td class="mut">${teamTag(G.byId[x.id].teamIdx)}</td><td class="mut">${roleLabel(x.role, x.goal, s.profile)}</td><td class="n">${!i ? '' : x.gap > 0 ? '+' + fmtT(x.gap) : 'z.t.'}</td>${hasGc ? gcCells(x.id) : ''}<td class="n">${g.green || ''}</td><td class="n">${g.kom || ''}</td><td class="n">${pts || ''}</td></tr>`; };
  let full = F.slice();
  const ptsOf = x => { const i = posOf[x.id]; return (s.top[i] && s.top[i].id === x.id) ? s.top[i].pts || 0 : 0; };
  if (sk === 'green' || sk === 'kom') full = full.filter(x => (gain[x.id] || {})[sk]).sort((a, b) => gain[b.id][sk] - gain[a.id][sk]);
  if (sk === 'pts') full = full.filter(ptsOf).sort((a, b) => ptsOf(b) - ptsOf(a));
  if (sk === 'gc' && hasGc) full.sort((a, b) => (gcPos[a.id] || 999) - (gcPos[b.id] || 999));
  if (sk === 'team') full.sort((a, b) => (mine(b.id) - mine(a.id)) || G.byId[a.id].teamIdx - G.byId[b.id].teamIdx || posOf[a.id] - posOf[b.id]);
  h += full.map(rowHtml).join('') + s.out.map(o => `<tr class="${mine(o.id) ? 'me' : ''} more hide"><td>–</td><td>${name(o.id)}</td><td class="mut">${teamTag(G.byId[o.id].teamIdx)}</td><td class="mut" colspan="${hasGc ? 7 : 5}">${OUT_TXT(o.why)}</td></tr>`).join('') + '</table></div>';
  const more = `Volledige uitslag (${full.length} renners${s.out.length ? ', ' + s.out.length + ' uitgevallen' : ''})`;
  if (full.length > 20 && sk === 'pos') h += `<button class="sec sm mt8" onclick="const c=this.previousElementSibling.querySelectorAll('.more');const show=c[0].classList.contains('hide');c.forEach(x=>x.classList.toggle('hide',!show));this.textContent=show?'Alleen top 20':'${more}'">${more}</button>`;
  const list = key => Object.entries(gain).filter(([, v]) => v[key]).sort((a, b) => b[1][key] - a[1][key]).slice(0, 8).map(([id, v]) => (mine(+id) ? '<b>' : '') + name(+id) + (mine(+id) ? '</b>' : '') + ' ' + v[key]).join(', ');
  const notes = [];
  if (s.profile !== 'TT') notes.push(`${JERSEY.green} ${list('green') || '–'}`, `${JERSEY.kom} ${list('kom') || '–'}`);
  const gelUsed = me().riders.filter(r => (r.gelLog || []).includes(s.no));
  if (gelUsed.length) notes.push(`⚡ Gel: ${gelUsed.map(r => esc(r.name)).join(', ')} · nog ${me().gels} over`);
  if (s.teamDay && G.cfg.teamDaily && s.profile !== 'F') notes.push(`Ploegen van de dag: ${s.teamDay.slice(0, 5).map((ti, i) => (ti === G.human ? '<b>' : '') + teamTag(ti) + (ti === G.human ? '</b>' : '') + ' ' + G.cfg.teamDaily[i]).join(', ')}`);
  const myR = me().riders.filter(r => r.hist && r.hist.some(z => z.no === s.no)).map(r => { const z = r.hist.find(q => q.no === s.no); return `${esc(shortName(r.name))} ${roleLabel(z.role, null, s.profile).toLowerCase()} −${z.cost}`; });
  if (myR.length) notes.push('Verbruik: ' + myR.join(' · '));
  h += `<div class="mt12">${notes.map(x => `<div class="mut my4">${x}</div>`).join('')}</div></div>`;
  return h;
}
function standingsHtml() {
  const ranked = G.teams.slice().sort((a, b) => b.total - a.total), top = Math.max(1, ranked[0].total);
  const cl = classificationsFor();
  let h = '<div class="grid wide"><div class="card"><h2>Managers</h2><div class="mut mb8">Punten × verwachtingsfactor = totaal. Een sterke draft krijgt iets minder per punt, een zwakke iets meer.</div><div class="scroll"><table><tr><th></th><th>Ploeg</th><th class="n">Ptn</th><th class="n">Factor</th><th class="n">Totaal</th></tr>' + ranked.map((t, i) => `<tr class="${t.human ? 'me' : ''}"><td class="pos">${i + 1}</td><td>${teamTag(t.idx)}${t.player ? ' <span class="mut">· speler</span>' : ''}<div class="mgr-bar"><div style="width:${(t.total / top * 100).toFixed(1)}%"></div></div></td><td class="n mut">${t.raw ?? t.total}</td><td class="n" style="color:${(t.factor || 1) < 1 ? 'var(--red)' : (t.factor || 1) > 1 ? 'var(--grn)' : 'var(--mut)'}">${fx(t.factor)}</td><td class="n"><b>${t.total}</b></td></tr>`).join('') + '</table></div></div>';
  const line = (r, i, v) => `<tr class="${r.teamIdx === G.human ? 'me' : ''}"><td class="pos">${i + 1}</td><td><b>${esc(r.name)}</b></td><td class="mut">${teamTag(r.teamIdx)}</td><td class="n">${v}</td></tr>`;
  if (cl) {
    const l = cl.gc[0].gcTime;
    h += '<div class="card"><h2>Klassementen</h2><h3>' + JERSEY.gc + ' Algemeen</h3><div class="scroll"><table>' + cl.gc.slice(0, 10).map((r, i) => line(r, i, i ? '+' + fmtT(r.gcTime - l) : fmtT((G.baseTime || 0) + r.gcTime))).join('') + '</table></div>';
    h += '<h3>' + JERSEY.green + ' Punten</h3><div class="scroll"><table>' + cl.green.filter(r => r.green > 0).slice(0, 5).map((r, i) => line(r, i, r.green)).join('') + '</table></div><h3>' + JERSEY.kom + ' Berg</h3><div class="scroll"><table>' + cl.kom.filter(r => r.kom > 0).slice(0, 5).map((r, i) => line(r, i, r.kom)).join('') + '</table></div></div>';
  }
  const t = me(), keys = { stage: 'Etappes', gcDaily: 'Geel dag', greenDaily: 'Groen dag', komDaily: 'Bollen dag', combat: 'Strijdlust', gcFinal: 'Geel eind', greenFinal: 'Groen eind', komFinal: 'Bollen eind', superComb: 'Supercombatief', team: 'Ploegen' };
  h += '<div class="card"><h2>Jouw punten</h2><table>' + Object.entries(keys).filter(([k]) => t.points[k]).map(([k, l]) => `<tr><td>${l}</td><td class="n">${t.points[k]}</td></tr>`).join('') + (t.capCut ? `<tr><td>Renner-plafond <span class="mut">(boven ${G.cfg.riderCap.from} per renner telt ${Math.round(G.cfg.riderCap.factor * 100)}%)</span></td><td class="n">−${t.capCut}</td></tr>` : '') + `<tr><td>Punten</td><td class="n">${t.raw ?? t.total}</td></tr><tr><td>Verwachtingsfactor <span class="mut">(${t.strengthRank}e sterkste draft)</span></td><td class="n">${fx(t.factor)}</td></tr><tr class="me"><td><b>Totaal</b></td><td class="n"><b>${t.total}</b></td></tr></table></div></div>`;
  return h;
}
function renderEnd() {
  if (LASTLOG && !liveSeen(LASTLOG)) { paint(liveHtml(LASTLOG), 'endlive'); runLive(LASTLOG, () => { markLiveSeen(LASTLOG); renderEnd(); }); return; }
  const ranked = G.teams.slice().sort((a, b) => b.total - a.total), pos = ranked.findIndex(t => t.human) + 1;
  const n = id => esc(G.byId[id].name), mine = id => G.byId[id].teamIdx === G.human, t = me();
  let h = `<div class="hero"><div class="eyebrow">Einde van de ronde</div><h1>Jij eindigt ${pos}e</h1><div class="lead">${t.raw} punten ${fx(t.factor)} = <b>${t.total}</b> · ${t.strengthRank}e sterkste draft van ${ranked.length}</div></div>`;
  h += `<div class="grid wide"><div class="card"><h2>Managers</h2>${(() => { const ids = ranked.slice(0, 3); return `<div class="podium">${[1, 0, 2].map(i => ids[i] ? `<div class="step p${i + 1}">${jerseySvg(ids[i].color || '#64748b', ids[i].color2 || '#fff', 'kit big')}<b>${esc(ids[i].name)}</b><small>${ids[i].total} punten</small><div class="block2">${i + 1}</div></div>` : '').join('')}</div>`; })()}</div>`;
  h += `<div class="card"><h2>Truien</h2>${podiumHtml(G.cl.gc.slice(0, 3).map(r => r.id), id => '+' + fmtT(G.byId[id].gcTime - G.byId[G.cl.gc[0].id].gcTime))}<div class="mut">${JERSEY.green} ${n(G.cl.green[0].id)} · ${JERSEY.kom} ${n(G.cl.kom[0].id)}${G.superComb ? ' · Supercombatief: ' + n(G.superComb) : ''}</div></div></div>`;
  h += '<div class="card"><h2>Etappes</h2><div class="scroll"><table><tr><th>Rit</th><th>Type</th><th>Winnaar</th><th>2</th><th>3</th></tr>';
  G.stages.filter(s => !s.rest).forEach(s => { h += `<tr><td class="pos">${s.no}</td><td><span class="pill ${s.profile}">${SUB_NAME[s.sub]}</span></td>` + s.top.slice(0, 3).map(x => `<td>${mine(x.id) ? '<b class="c-acc">' : ''}${n(x.id)}${mine(x.id) ? '</b>' : ''} <span class="mut">${teamTag(G.byId[x.id].teamIdx)}</span></td>`).join('') + '</tr>'; });
  h += '</table></div></div>';
  h += '<div class="card"><h2>Jouw punten per rit</h2><div class="scroll"><table><tr><th>Rit</th><th class="n">Etappe</th><th class="n">Geel</th><th class="n">Groen</th><th class="n">Bollen</th><th class="n">Strijdlust</th><th class="n">Ploegen</th><th class="n">Eind</th><th class="n">Totaal</th></tr>';
  t.ledger.forEach(r => { const e = (r.gcFinal || 0) + (r.greenFinal || 0) + (r.komFinal || 0) + (r.superComb || 0); const tot = Object.entries(r).filter(([k]) => k !== 'no').reduce((a, [, v]) => a + v, 0); h += `<tr><td>${r.no === 'eind' ? 'Eindklassementen' : r.no}</td><td class="n">${r.stage || ''}</td><td class="n">${r.gcDaily || ''}</td><td class="n">${r.greenDaily || ''}</td><td class="n">${r.komDaily || ''}</td><td class="n">${r.combat || ''}</td><td class="n">${r.team || ''}</td><td class="n">${e || ''}</td><td class="n"><b>${tot}</b></td></tr>`; });
  h += '</table></div></div>';
  if (LASTLOG) h += stageResultHtml(LASTLOG);
  h += standingsHtml();
  paint(h, 'end');
}

// ---------- de rit plannen ----------
let OPEN_REACT = null, REACT_SORT = 'gc';
let OPEN_RIDER = null, JUST_OPENED = null;
const ROLE_COL = { kopman: '#ffd31a', knecht: '#c9c7c0', shadow: '#5aa2ff', vrij: '#ff8a1f', vlucht: '#ff5d8f', 'vlucht:kom': '#e3322b', 'vlucht:green': '#1fb35a', 'defend:kom': '#e3322b', beschermd: '#b392ff', grup: '#5d6068' };
const RACE_SHORT = { rustig: 'Knechten sparen', tempo: 'Rit iets zwaarder', hard_laat: 'Rivalen lossen laat', hard_vroeg: 'Zwaar voor iedereen' };
const isLocked = () => !!(typeof ONLINE !== 'undefined' && ONLINE.state && ONLINE.state.myReady);
const qa = sel => document.querySelectorAll(sel);
function rerender() { const y = window.scrollY; renderStagePlan(); window.scrollTo(0, y); }
// een rij knoppen waarvan er één gekozen is
function seg(options, current, attr, id, cls = '') {
  return `<div class="seg ${cls}">${options.map(([v, l, small]) => `<button class="${String(current) === String(v) ? 'on' : ''}" data-${attr}="${id}" data-v="${v}">${l}${small ? `<small>${small}</small>` : ''}</button>`).join('')}</div>`;
}

// ---------- assistent ----------
function assistantLines(up, fam) {
  const S = suggestion(), R = S.roles, rank = favRank(up.stage), t = me(), alive = t.riders.filter(r => !r.out);
  const rk = id => rank.indexOf(id) + 1, L = [];
  const ATKL = id => { const o = atkOptions(up.stage.type, 'kopman', up.stage).find(y => y[0] === id); return o ? (o[1] + (o[2] ? ' (' + o[2] + ')' : '')).toLowerCase() : id; };
  const ATKN = { slot: fam === 'M' ? 'op de slotklim' : 'in de finale', voorlaatste: fam === 'M' ? 'op de voorlaatste klim' : 'op de voorlaatste helling', eerste: 'van ver', laatste: 'in de laatste kilometers' };
  if (fam === 'TT') {
    const v = alive.filter(r => R[r.id].role === 'kopman');
    L.push(`Voluit: ${v.map(r => '<b>' + nmOf(r.id) + '</b>').join(', ') || 'niemand'}. De rest rijdt rustig om krachten te sparen.`);
  } else {
    alive.filter(r => R[r.id].role === 'kopman').forEach(r => {
      const k = rk(r.id), ks = alive.filter(x => R[x.id].protect === r.id).length;
      L.push(`<b>${nmOf(r.id)}</b> rijdt voor de rit met ${ks} knecht${ks === 1 ? '' : 'en'}. ${k <= 3 ? `${k === 1 ? 'De grootste' : 'Een van de grootste'} kanshebber${k === 1 ? '' : 's'} (${k}e).` : k <= 12 ? `Hoort bij de kanshebbers (${k}e).` : `Winnen wordt moeilijk (${k}e), ereplaatsen leveren ook punten op.`}${fam !== 'F' && R[r.id].atk && R[r.id].atk !== 'geen' ? ` Aanvallen: ${V5() ? ATKL(R[r.id].atk) : ATKN[R[r.id].atk]}.` : fam !== 'F' ? ' Afwachten en reageren.' : ''}`);
    });
    alive.filter(r => R[r.id].role === 'beschermd').forEach(r => L.push(`<b>${nmOf(r.id)}</b> blijft beschermd in het peloton en spaart zich.`));
    alive.filter(r => R[r.id].role === 'vrij').forEach(r => L.push(`<b>${nmOf(r.id)}</b> krijgt vrijheid in de finale (${rk(r.id)}e kanshebber).`));
    if (!alive.some(r => ['kopman', 'vrij'].includes(R[r.id].role))) L.push('Niemand kan vandaag mee voor de zege in het peloton. Gok op de vlucht en laat de rest sparen.');
    alive.filter(r => R[r.id].role === 'vlucht').forEach(r => L.push(`<b>${nmOf(r.id)}</b> zoekt de vlucht${R[r.id].goal === 'kom' ? ' voor de bergpunten' : R[r.id].goal === 'green' ? ' voor de tussensprint' : ''}.`));
    const gr = alive.filter(r => R[r.id].role === 'grup');
    if (gr.length) L.push(`${gr.map(r => `<b>${nmOf(r.id)}</b> (${Math.round(r.stamina)})`).join(', ')} ${gr.length > 1 ? 'sparen' : 'spaart'} zich in de groupetto.`);
    L.push(S.race === 'hard_laat' ? 'Koersplan: <b>de finale hard maken</b>, onze kopman is een van de sterksten.' : 'Koersplan: <b>rustig</b>, laat anderen het werk doen.');
  }
  const next = G.course.slice(G.ci + 1).filter(c => c.type !== 'REST').slice(0, 2);
  const foot = next.length ? `Vooruitblik: ${next.map(c => SUB_NAME[c.type].toLowerCase()).join(', daarna ')}.${next.some(c => FAM[c.type] === 'M') ? ' Spaar wie je in de bergen nodig hebt.' : ''}` : '';
  return { L, foot };
}
function assistantCard(up, fam) {
  const { L, foot } = assistantLines(up, fam);
  return `<div class="card assist"><h2>Je assistent stelt voor</h2><ul>${L.map(x => `<li>${x}</li>`).join('')}</ul>${foot ? `<div class="help">${foot}</div>` : ''}<button class="sec sm mt10" data-tpl="ai"><span class="btn-label">Voorstel overnemen <span class="arrow">→</span></span></button></div>`;
}

// ---------- voorspelling ----------
function predictionHtml(up) {
  const s = up.stage, fam = FAM[s.type], rank = favRank(s);
  const all = G.teams.flatMap(t => t.riders.filter(r => !r.out)), lead = Math.min(...all.map(r => r.gcTime));
  const stars = i => i < 3 ? '★★★' : i < 7 ? '★★<span class="mut">★</span>' : '★<span class="mut">★★</span>';
  let h = `<div class="grid wide"><div class="card"><h2>Favorieten <span class="mut">etappe ${up.no}</span></h2><div class="mut mb8">Volgens sterkte op dit terrein en vorm (stamina). Tactiek, pech en dagvorm kunnen alles veranderen.</div><div class="scroll"><table><tr><th>#</th><th>Renner</th><th>Ploeg</th><th>Type</th><th class="n">Stamina</th><th>Kans</th></tr>` +
    rank.slice(0, 12).map((id, i) => { const r = G.byId[id]; return `<tr class="${r.teamIdx === G.human ? 'me' : ''}"><td class="pos">${i + 1}</td><td><b>${esc(r.name)}</b></td><td class="mut">${teamTag(r.teamIdx)}</td><td class="mut">${CATN[r.cat]}</td><td class="n">${Math.round(r.stamina)}</td><td class="c-acc">${stars(i)}</td></tr>`; }).join('') + '</table></div></div>';
  if (fam !== 'TT') {
    const L = [];
    // gemeten in gesimuleerde rondes: hoe vaak de vlucht het haalt per soort rit
    const vb = (V9() ? { F: 0.03, C: 0.12, HU: 0.33, MU: 0.33, M: 0.45, H: 0.49 } : { F: 0.2, C: 0.27, HU: 0.44, MU: 0.25, M: 0.38, H: 0.65 })[s.type] ?? 0.3;
    const why = vb < 0.25 ? ' De sprintersploegen rijden meestal achter de vlucht.' : vb >= 0.45 ? ' Weinig ploegen hebben er belang bij om ze terug te halen.' : ' Het hangt af van wie er mee zit en wie wil werken.';
    L.push(['Vlucht', `Kans dat de vlucht het haalt: <b>${vb < 0.25 ? 'klein' : vb < 0.45 ? 'middelmatig' : 'groot'}</b>.${why}`]);
    if (fam === 'M' || s.type === 'HU' || (fam === 'H' && hillyOf(s) > 0.6)) {
      const gcTop = rank.slice(0, 6).map(id => G.byId[id]).filter(r => r.st.GC > 0.85).slice(0, 3);
      if (gcTop.length) L.push(['Wie maakt het hard', `${gcTop.map(r => `${teamTag(r.teamIdx)} <span class="mut">(${esc(r.name)})</span>`).join(', ')}. Sterke klassementsploegen maken de finale vaak zwaar.`]);
    } else L.push(['Koers', 'Waarschijnlijk een rustige dag tot de finale; klassementsploegen houden hun kopman beschermd.']);
    if (s.weather && s.weather.wind) L.push(['Zijwind', 'Kans op waaiers. Ploegen met klassementsmannen rijden meestal vooraan.']);
    const tired = all.filter(r => r.teamIdx !== G.human && r.stamina < 45 && (r.gcTime - lead < 600 || r.green > 80 || r.kom > 20)).sort((a, b) => a.stamina - b.stamina).slice(0, 6);
    L.push(['Vermoeide rivalen', tired.length ? tired.map(r => `${esc(r.name)} <span class="mut">(${Math.round(r.stamina)})</span>`).join(', ') + '. Wie moe is, kan vandaag een crisis krijgen.' : 'Niemand van de kanshebbers zit echt diep.']);
    h += `<div class="card"><h2>Verwachte koers</h2>${L.map(([k, v]) => `<div class="block"><div class="sub-h">${k}</div><div>${v}</div></div>`).join('')}</div>`;
  }
  return h + '</div>';
}

// ---------- de rit zelf ----------
const ptsTxt2 = a => a.slice(0, 5).join('-') + (a.length > 5 ? '…' : '');
function pointsHtml(s) {
  const pl = pointsPlan(s), ev = [];
  pl.sprints.forEach(x => ev.push([x.km, 0, `<span class="pill" style="box-shadow:inset 3px 0 0 var(--grn)">Tussensprint</span> <span class="mut">${ptsTxt2(x.pts)}</span>`]));
  pl.climbs.forEach(c => ev.push([c.km, c.finish ? 2 : 1, `<span class="pill" style="box-shadow:inset 3px 0 0 ${CAT_COL[c.cat]}">${c.cat === 'HC' ? 'Buiten categorie' : 'Cat ' + c.cat}</span> <span class="mut">${climbTxt(climbAt(s, c.km))}</span>${c.decisive ? ' <b>laatste klim</b>' : ''} <span class="mut">${ptsTxt2(c.pts)}</span>`]));
  ev.push([s.km, 3, `<span class="pill">Finish</span> <span class="mut">groene punten ${ptsTxt2((G.cfg.greenFinish && G.cfg.greenFinish[FAM[s.type]]) || pl.finishGreen)}${G.cfg.teamDaily && FAM[s.type] !== 'F' ? ' · ploegenuitslag ' + ptsTxt2(G.cfg.teamDaily) + ' managerpunten' : ''}</span>`]);
  return `<div class="sub-h mt16">Punten onderweg</div><div class="ptsline">${ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => `<span class="k">km ${x[0]}</span><span>${x[2]}</span>`).join('')}</div>` + (pl.climbs.length ? `<div class="help">Bergpunten onderweg gaan naar de vlucht. Op de laatste klim pakken bij een aankomst bergop de besten van de dag de punten, anders de vlucht als die vooruit blijft.</div>` : '');
}
// hoe zwaar de rit is en wie dat bevoordeelt (heuvelritten altijd; bergritten vanaf v14)
function zwaarteHtml(s) {
  const fam = FAM[s.type]; let x = null, tip = '';
  if (s.type === 'H' && typeof hillyOf === 'function') { x = hillyOf(s); tip = 'Licht: kracht en sprint wegen zwaarder. Zwaar: heuvels.'; }
  else if (fam === 'M' && s.type !== 'TTM' && typeof mountainOf === 'function') { x = mountainOf(s, G.cfg); tip = 'Licht: ook puncheurs maken kans. Zwaar: klimmers met uithouding, en grotere verschillen.'; }
  let slot = '';
  if (fam === 'M' && s.type !== 'TTM' && s.climbLen) { const e = elevOf(s), last = e && e.climbs.slice().sort((a, b) => b.km - a.km)[0]; if (last && chWord(last.ch, last)) slot = `<div class="fact" title="${last.ch > 0 ? 'Een steile slotklim: explosieve klimmers met heuvels en kracht hebben een voordeel.' : 'Een lange, geleidelijke slotklim: klimmers met veel uithouding hebben een voordeel.'}"><small>Slotklim</small><b>${chWord(last.ch, last)}</b></div>`; }
  if (x == null) return slot;
  return `<div class="fact" title="${tip}"><small>Zwaarte</small><b>${x < 0.34 ? 'licht' : x < 0.67 ? 'gemiddeld' : 'zwaar'}</b></div>` + slot;
}
function stageInfoHtml(up) {
  const s = up.stage, fam = FAM[s.type], t = me();
  let h = `<div class="card"><div class="stagehead"><h2>Etappe ${up.no} · ${SUB_NAME[s.type]}</h2><span class="mut">${esc(s.finish || '')}</span></div>${profileTv(s, { h: 170 })}
    <div class="facts"><div class="fact"><small>Afstand</small><b>${s.km} km</b></div><div class="fact"><small>Beklimmingen</small><b>${(s.climbs || []).length || '–'}</b></div>${zwaarteHtml(s)}${elevOf(s) ? `<div class="fact"><small>Hoogtemeters</small><b>${hm(elevOf(s).gain)}</b></div>` : ''}${s.cobbles ? `<div class="fact"><small>Kasseistroken</small><b>${s.cobbles}</b></div>` : ''}<div class="fact"><small>Weer</small><b>${weatherTxt(s.weather)}</b></div>${up.restBefore ? '<div class="fact"><small>Vooraf</small><b>Rustdag</b></div>' : ''}</div>`;
  h += fam === 'TT' ? `<div class="help">Tijdrit: iedereen rijdt individueel. Kies per renner voluit of rustig; rustig spaart stamina maar kost tijd. Geen tussensprint en geen bergpunten; aan de finish groene punten ${ptsTxt2(G.cfg.greenFinish.TT)}.</div>` : pointsHtml(s);
  h += '</div><div class="grid wide">';
  // komende ritten
  let nr = G.stageNo;
  const rows = G.course.slice(G.ci).map(c => { if (c.type === 'REST') return '<div class="course-row rest"><span></span><span>Rustdag · +20 stamina</span></div>'; nr++; return `<div class="course-row"><span class="no">${nr}</span><span><span class="pill ${FAM[c.type]}">${SUB_NAME[c.type]}</span></span><span class="num mut">${c.km} km${elevOf(c) && FAM[c.type] !== 'TT' ? ` · ${hm(elevOf(c).gain)}` : ''}</span><span class="prof">${profileSvg(c.profile, FAM[c.type], 200, 30)}</span><span class="clm mut">${climbsTxt(c)}</span></div>`; });
  h += `<div class="card"><h2>Komende ritten <span class="mut">${G.course.slice(G.ci).filter(c => c.type !== 'REST').length} te gaan</span></h2>${rows.join('')}</div>`;
  h += `<div class="card"><h2>Jouw renners</h2><div class="mut mb8">${CAPONLY() ? capTxt() + ' · ' + t.strengthRank + 'e sterkste draft van ' + G.teams.length : t.expect ? 'Verwacht ' + t.strengthRank + 'e van ' + G.teams.length + ' · verwachtingsfactor ' + fx(t.factor) : 'Verwachtingsfactor ' + fx(t.factor) + ' · ' + t.strengthRank + 'e sterkste draft van ' + G.teams.length}</div><div class="scroll"><table><tr><th>Renner</th><th>Type</th><th>Stamina</th><th>Gisteren</th></tr>${t.riders.map(r => { const z = r.hist && r.hist[r.hist.length - 1]; return `<tr><td><b>${esc(r.name)}</b></td><td class="mut">${CATN[r.cat]}</td><td>${r.out ? '<span class="mut">' + OUT_TXT(r.out) + '</span>' : stamBar(stamOf(r))}</td><td class="mut">${z ? roleLabel(z.role, null, LASTLOG ? LASTLOG.profile : fam).toLowerCase() + ' (−' + z.cost + ')' : '–'}</td></tr>`; }).join('')}</table></div></div></div>`;
  return h;
}

// ---------- plan: formatie, opstelling, ploegtactiek ----------
function roleSummary(r, x, fam, sub, R) {
  const key = roleKey(x);
  let title = roleLabel(x.role, x.goal, fam), s2 = '';
  if (x.defend) { title = 'Bollentrui verdedigen'; s2 = 'anders ' + (x.role === 'grup' ? 'groupetto' : x.protect ? 'knecht van ' + esc(shortName(G.byId[x.protect].name)) : 'knecht'); }
  else if (x.role === 'knecht') s2 = x.protect ? `${x.pos}e knecht van ${esc(shortName(G.byId[x.protect].name))}` : 'werkt voor niemand';
  else if (x.role === 'grup' && fam !== 'TT') s2 = x.protect ? 'helpt ' + esc(shortName(G.byId[x.protect].name)) : 'spaart zich';
  else if (ATK_ROLES.includes(x.role) && fam !== 'TT') {
    const o = atkOptions(sub, x.role).find(y => y[0] === (x.atk || 'geen'));
    s2 = o ? o[1] : '';
    if (fam !== 'F') s2 += ` · reageert op ${(x.react || []).length}`;
    if (x.role === 'kopman') { const ks = Object.values(R).filter(y => y.role === 'knecht' && y.protect === r.id).length; s2 = `${ks} knecht${ks === 1 ? '' : 'en'} · ` + s2; }
  }
  // v21: verwacht verbruik van deze rol (aanvallen en reageren komen erbij)
  if (G.cfg && G.cfg.staminaFit && typeof staminaEstimate === 'function') {
    const sup = x.role === 'kopman' ? Object.values(R).filter(y => y.role === 'knecht' && y.protect === r.id).length : 0;
    const e = staminaEstimate(G.cfg, G.teams.flatMap(t => t.riders), r, x.role, sub, { support: sup, protect: x.protect });
    if (e != null) s2 += `${s2 ? ' · ' : ''}<span class="costest" title="Verwacht verbruik voor deze rol op dit terrein. Een harde koers, aanvallen en reageren kosten extra.">≈ −${e} stamina</span>`;
  }
  return { key, title, sub: s2 };
}
function riderEditor(r, x, ctx) {
  const { fam, sub, kops, grups } = ctx, key = roleKey(x);
  let h = `<div class="rr-edit"><div><div class="sub-h">Rol</div><div class="rolegrid">` + roleOptions(fam).map(([k, l]) => `<button class="${key === k ? 'on' : ''}" data-setrole="${r.id}:${k}" style="--role:${ROLE_COL[k] || '#5d6068'}"><i></i>${l}</button>`).join('') + '</div></div>';
  if (x.defend) h += `<div><div class="sub-h">Als er geen gevaar in de vlucht zit</div>${seg([['grup', 'Groupetto'], ['knecht', 'Knecht'], ...kops.map(k => ['k' + k.id, 'Knecht van ' + esc(shortName(k.name))])], x.role === 'grup' ? 'grup' : x.protect ? 'k' + x.protect : 'knecht', 'fallback', r.id)}</div>`;
  else if (x.role === 'knecht') {
    const pk = x.protect && G.byId[x.protect];
    h += `<div><div class="sub-h">Werkt voor</div>${seg([['', 'Niemand'], ...kops.filter(k => k !== r).map(k => [k.id, esc(shortName(k.name)) + (k.realTeam && k.realTeam === r.realTeam ? ' 🤝' : '')]), ...(ctx.vl || []).map(k => [k.id, esc(shortName(k.name)), 'als hij de vlucht mist'])], x.protect || '', 'prot', r.id)}${pk && ctx.R[pk.id] && ctx.R[pk.id].role === 'vlucht' ? `<div class="help">Mist ${esc(shortName(pk.name))} de vlucht, dan werkt hij voor hem. Zit ${esc(shortName(pk.name))} wel vooraan, dan helpt hij je kopman, of niemand als je er geen hebt.</div>` : ''}${pk && pk.realTeam === r.realTeam ? `<div class="chem-note mt6">🤝 Ploegchemie: helpt ${esc(pk.name)} ${Math.round(G.cfg.chem * 100)}% beter</div>` : ''}</div>`;
  } else if (x.role === 'grup' && fam !== 'TT') {
    h += `<div><div class="sub-h">Helpt in de groupetto</div>${seg([['', 'Niemand'], ...grups.filter(k => k !== r).map(k => [k.id, esc(shortName(k.name))])], x.protect || '', 'prot', r.id)}</div>`;
  }
  // v9: wat doet een vluchter die er niet bij zit?
  if (x.role === 'vlucht' && fam !== 'TT' && V9()) {
    const fb = x.fallback || (x.goal ? 'k1' : 'k'), lead = kops.find(k => k !== r && ctx.R[k.id].role === 'kopman');
    const help = { k1: `Hij wordt de eerste knecht${lead ? ' van ' + esc(shortName(lead.name)) : ' van je kopman'}: handig als hij sterk is.`, k: `Hij sluit achteraan aan bij de knechten${lead ? ' van ' + esc(shortName(lead.name)) : ''}.`, vrij: 'Hij rijdt voor eigen kans, zonder iemand te helpen.', kopman: 'Hij wordt (weer) kopman. Kies dit als je je kopman in de vlucht stuurt.' }[fb];
    const mates = (ctx.vl || []).filter(k => k !== r && !ctx.R[k.id].vprotect);
    if (V16() && mates.length) { const vp = x.vprotect || '', L = vp && G.byId[vp];
      h += `<div><div class="sub-h">In de vlucht</div>${seg([['', 'Rijdt voor zichzelf'], ...mates.map(k => [k.id, 'Knecht van ' + esc(shortName(k.name))])], vp, 'vprot', r.id)}<div class="help">${L ? `Zitten ze er allebei in, dan werkt hij voor ${esc(shortName(L.name))}: hij helpt in de finale en geeft zijn eigen kans op. Haalt ${esc(shortName(L.name))} de vlucht niet, dan rijdt hij voor zichzelf.` : 'Hij rijdt voor eigen kans. Stuur je twee man mee, dan kan de ene knecht zijn van de andere.'}</div></div>`; }
    h += `<div><div class="sub-h">Als hij de vlucht mist</div>${seg([['k1', 'Eerste knecht'], ['k', 'Knecht achteraan'], ['vrij', 'Vrijbuiter'], ['kopman', 'Kopman']], fb, 'miss', r.id)}<div class="help">${help} De mislukte poging kost wel wat kracht.</div></div>`;
  }
  const atkO = ATK_ROLES.includes(x.role) ? atkOptions(sub, x.role) : [];
  const vk = x.role === 'vlucht' && x.vprotect && V16(); // v16: knecht in de vlucht valt alleen aan als zijn kopman er niet bij zit
  if (atkO.length) {
    const av = x.atk || 'geen';
    if (fam !== 'F' && V5()) {
      // v5: aanvalspunten op het parcours, met de inschatting van de assistent
      const st = upcomingStage(G).stage, P = attackPoints(st), odds = atkOdds(r, st), best = bestAtk(odds), cur = P.find(p => p.id === av);
      const opts = atkO.map(([id, l, sm]) => [id, l, [sm, odds && odds[id] ? chanceWord(odds[id].p) : '', id === best ? '<b class="atk-star">★ assistent</b>' : ''].filter(Boolean).join(' · ')]);
      const mark = cur && cur.kind !== 'geen' ? `<div class="pm atkpt" style="left:${(cur.at / st.km * 100).toFixed(2)}%;bottom:0"><i>${esc(shortName(r.name))}</i></div>` : '';
      h += `<div><div class="sub-h">${vk ? 'Als zijn kopman de vlucht mist, aanvallen' : x.role === 'vlucht' ? 'Als de vlucht standhoudt, aanvallen' : 'Aanvallen'}</div>${profileTv(st, { h: 64, axis: false, extra: mark })}${seg(opts, av, 'atk', r.id, 'block atkseg')}<div class="help">${av === 'vrij' ? ATK_HELP.vrij : cur ? atkHelpV5(cur, st) : ''}${odds && odds[av] ? '<br><span class="atk-why">' + atkWhy(odds[av], r) + '</span>' : ''}${best !== av ? `<br><span class="atk-why">De assistent kiest: ${esc((atkO.find(o => o[0] === best) || [, 'niet aanvallen'])[1])}.</span>` : ''}</div></div>`;
    } else
    h += `<div><div class="sub-h">${vk ? 'Als zijn kopman de vlucht mist, aanvallen' : x.role === 'vlucht' ? 'Als de vlucht standhoudt, aanvallen' : fam === 'F' ? 'Sprint' : 'Aanvallen'}</div>${seg(atkO, av, 'atk', r.id)}<div class="help">${ATK_HELP[av] || ''}</div></div>`;
    if (fam !== 'F' || V17()) h += `<div class="row between"><span>Reageert op <b>${(x.react || []).length}</b> renner${(x.react || []).length === 1 ? '' : 's'} uit zijn reactielijst</span><button class="sec sm" data-ropen="${r.id}"><span class="btn-label">Reactielijst <span class="arrow">→</span></span></button></div>`;
  }
  // v17: meespringen in de vlucht met renners uit de reactielijst (ook voor knechten)
  if (V17() && fam !== 'TT' && x.role !== 'vlucht' && x.role !== 'grup' && x.role !== 'beschermd') {
    if (x.role === 'knecht') h += `<div class="row between"><span>Reactielijst: <b>${(x.react || []).length}</b> renner${(x.react || []).length === 1 ? '' : 's'}</span><button class="sec sm" data-ropen="${r.id}"><span class="btn-label">Reactielijst <span class="arrow">→</span></span></button></div>`;
    h += `<div><label class="switch"><input type="checkbox" data-vf="${r.id}"${x.vf ? ' checked' : ''}><span class="knob"></span><span><b>Springt mee in de vlucht</b></span></label><div class="help">${x.vf ? `Gaat iemand uit zijn reactielijst mee in de vlucht, dan probeert hij erbij te springen. Lukt het, dan rijdt hij de rest van de dag in de vlucht${x.role === 'kopman' ? ', zonder zijn knechten' : ''}. Een mislukte poging kost kracht.` : 'Uit: hij laat de vlucht gaan, ook als er renners uit zijn reactielijst in zitten.'}</div></div>`;
  }
  const help = (V12() && ROLE_HELP_V12[key]) || ROLE_HELP[key];
  if (help && fam !== 'TT') h += `<div class="help m0">${help}</div>`;
  return h + '</div>';
}
function riderRow(r, x, ctx) {
  const { fam, sub, plan, gl, R, locked } = ctx;
  if (r.out) return `<div class="rr rider-out"><div class="rr-head"><div class="rr-name"><b>${esc(r.name)}</b><span>${CATN[r.cat]} · ${OUT_TXT(r.out)}</span></div></div></div>`;
  const S = roleSummary(r, x, fam, sub, R), open = OPEN_RIDER === r.id && !locked, gel = plan.gels.includes(r.id);
  const warn = stamOf(r) < 35 && fam !== 'F' ? '<div class="warnline">Crisisgevaar: te weinig stamina voor een zware dag</div>' : '';
  return `<div class="rr${open && JUST_OPENED !== r.id ? ' open' : ''}" data-rr="${r.id}" style="--role:${ROLE_COL[S.key] || '#5d6068'}"><div class="rr-head" data-open="${r.id}">
    <div class="rr-name"><b>${esc(r.name)}</b><span>${CATN[r.cat]}${r.realTeam ? ' · ' + esc(r.realTeam) : ''}</span>${warn}</div>
    ${stamBar(stamOf(r))}${miniStats(r, sub)}
    <div class="rr-role"><div>${S.title}<small>${S.sub}</small></div><span class="caret">▾</span></div>
    <button class="gelbtn${gel ? ' on' : ''}" data-gel="${r.id}" title="Gel: +${Math.round(G.cfg.gel.boost * 100)}% voor deze rit${G.cfg.gelKnecht ? ', bij een knecht meer steun voor zijn kopman' : ''}${G.cfg.gelBreak ? ', meer kans om mee te springen in de vlucht' : ''}"${gl <= 0 && !gel ? ' disabled' : ''}>⚡</button>
  </div><div class="rr-body"><div>${open ? riderEditor(r, x, ctx) : ''}</div></div></div>`;
}
function formationHtml(ctx) {
  const { fam, alive, R } = ctx, nm = r => esc(shortName(r.name));
  const grp = (f, label) => { const l = alive.filter(f); return l.length ? `<span><b>${label}</b>${l.map(nm).join(', ')}</span>` : ''; };
  if (fam === 'TT') return `<div class="groups">${grp(r => R[r.id].role === 'kopman', 'Voluit') || '<span><b>Voluit</b>niemand</span>'}${grp(r => R[r.id].role !== 'kopman', 'Rustig')}</div>`;
  let h = '<div class="formation">';
  const kops = alive.filter(r => R[r.id].role === 'kopman' || (R[r.id].role === 'beschermd' && alive.some(x => R[x.id].role === 'knecht' && R[x.id].protect === r.id)));
  kops.forEach(k => {
    const ks = alive.filter(r => R[r.id].role === 'knecht' && R[r.id].protect === k.id).sort((a, b) => R[a.id].pos - R[b.id].pos);
    h += `<div class="train"><div class="lead${ks.length ? '' : ' solo'}">${R[k.id].role === 'beschermd' ? 'Beschermd' : fam === 'F' ? 'Sprinter' : 'Kopman'} · ${esc(k.name)}</div>` + ks.map((r, i) => `<div class="car"><span class="n">${i + 1}</span>${nm(r)}${r.realTeam && r.realTeam === k.realTeam ? ' <span title="Ploegchemie">🤝</span>' : ''}<span class="mv"><button data-up="${r.id}" ${i ? '' : 'disabled'} title="Naar voren" aria-label="Naar voren">▲</button><button data-down="${r.id}" ${i < ks.length - 1 ? '' : 'disabled'} title="Naar achteren" aria-label="Naar achteren">▼</button></span></div>`).join('') + '</div>';
  });
  if (!kops.length) h += '<div class="mut">Geen kopman vandaag.</div>';
  h += '<div class="groups">' + grp(r => R[r.id].role === 'shadow', 'Schaduwkopman') + grp(r => R[r.id].role === 'vrij', 'Vrijbuiter') + grp(r => R[r.id].role === 'vlucht', 'Vlucht') + grp(r => R[r.id].defend, 'Bollen verdedigen') + grp(r => R[r.id].role === 'beschermd' && !kops.includes(r), 'Beschermd') + grp(r => R[r.id].role === 'grup' && !R[r.id].defend, 'Groupetto') + grp(r => R[r.id].role === 'knecht' && !R[r.id].protect && !R[r.id].defend, 'Zonder kopman') + '</div>';
  return h + '</div>';
}
function tacticsHtml(ctx) {
  const { fam, up, plan, gl } = ctx, s = up.stage, W = s.weather || {};
  const tpl = fam === 'TT' ? [['ttall', 'Iedereen voluit'], ['ttgc', 'Klassement en tijdrijders']] : [['sprint', 'Sprintdag'], ['berg', 'Kopman beschermen'], ['aanval', 'Aanvallen'], ['sparen', 'Sparen']];
  let h = `<div class="card tactics"><h2>Ploegtactiek</h2>`;
  h += `<div class="block"><div class="block-h"><b>Snel kiezen</b></div><div class="seg">${tpl.map(([k, l]) => `<button data-tpl="${k}">${l}</button>`).join('')}${PREV && fam !== 'TT' ? '<button id="btnPrev">Zoals vorige rit</button>' : ''}</div></div>`;
  if (fam !== 'TT') {
    const rp = plan.race || 'rustig';
    h += `<div class="block"><div class="block-h"><b>Koersplan</b></div>${seg(RACE_OPT(fam).map(([k, l]) => [k, l, RACE_SHORT[k]]), rp, 'race', 0, 'block')}<div class="help">${RACE_HELP[rp]}</div></div>`;
    h += `<div class="block"><label class="switch"><input type="checkbox" id="letwork"${plan.work === 'let' ? ' checked' : ''}><span class="knob"></span><span><b>Niet meewerken</b></span></label><div class="help">${plan.work === 'let' ? 'Je ploeg rijdt niet achter de vlucht, ook als ze er belang bij heeft. Je knechten sparen veel stamina, maar misschien blijft de vlucht weg.' : 'Het spel beslist of je ploeg achter de vlucht rijdt: volgens wat er te winnen valt en wie er nog meer voor de rit gaat.'}</div></div>`;
  }
  if (V17() && fam !== 'TT') { const nb = (plan.block || []).length, ter = typeof startTerrain === 'function' ? startTerrain(s) : 'vlak';
    h += `<div class="block"><div class="block-h"><b>Niet laten wegrijden</b><span class="mut">${nb} renner${nb === 1 ? '' : 's'}</span></div><div class="help">Je knechten houden deze renners uit de vlucht als ze het proberen, te beginnen bij de laatste knecht in de rij. De vlucht ontstaat hier ${ter === 'col' ? 'op een col: dan heb je knechten nodig die kunnen klimmen' : ter === 'heuvel' ? 'op de heuvels: knechten met heuvels houden het best tegen' : 'op het vlakke: rouleurs houden het best tegen'}.</div><button class="sec sm" data-ropen="-1"><span class="btn-label">Lijst <span class="arrow">→</span></span></button></div>`; }
  if (W.wind && fam !== 'TT') h += `<div class="block"><label class="switch"><input type="checkbox" id="front"${plan.front ? ' checked' : ''}><span class="knob"></span><span><b>Vooraan rijden in de wind</b></span></label><div class="help">Bij zijwind kan het peloton in waaiers breken. Vooraan zitten kost je knechten wat stamina, maar zo mis je de eerste groep bijna nooit.</div></div>`;
  if (fam === 'C') { const ty = plan.tyres || 'normaal'; h += `<div class="block"><div class="block-h"><b>Banden</b></div>${seg([['normaal', 'Normaal'], ['veilig', 'Breed en veilig'], ['snel', 'Smal en snel']], ty, 'tyres', 0)}<div class="help">${{ normaal: 'Gewone banden.', veilig: 'Veel minder lekke banden op de kasseien, maar iets trager.', snel: 'Iets sneller, maar meer kans op een lekke band.' }[ty]}</div></div>`; }
  const per = G.cfg.gel.perTeam;
  h += `<div class="block"><div class="block-h"><b>Gelletjes</b><span class="mut">${gl} van ${per} over</span></div><div class="gels">${Array.from({ length: per }, (_, i) => `<i class="${i < gl ? '' : 'used'}"></i>`).join('')}</div><div class="help">Tik op ⚡ bij een renner: hij rijdt deze rit ${Math.round(G.cfg.gel.boost * 100)}% sterker. Ze moeten de hele ronde meegaan.</div></div>`;
  return h + '</div>';
}
function planHtml(up) {
  const s = up.stage, fam = FAM[s.type], t = me(), plan = normalize(defaultPlan()), R = plan.roles, locked = isLocked();
  const alive = t.riders.filter(r => !r.out);
  const ctx = { fam, sub: s.type, up, plan, R, alive, locked, gl: t.gels - plan.gels.length, kops: alive.filter(r => R[r.id].role === 'kopman' || (V12() && R[r.id].role === 'beschermd')), vl: alive.filter(r => V16() && R[r.id].role === 'vlucht'), grups: alive.filter(r => R[r.id].role === 'grup') };
  let h = `<div class="plan${locked ? ' locked' : ''}"><div class="plan-main">`;
  if (locked) h += `<div class="locked-note"><span class="waitdot c-grn"></span><div><b>Je plan is ingediend.</b> Toch nog iets veranderen? Tik bovenaan op <b>Wijzigen</b>. Dat kan zolang de rit niet vertrokken is.</div></div>`;
  // rustdag vóór deze rit: bovenaan, want het is een echte keuze voor de hele ploeg
  if (up.restBefore) h += `<div class="card restcard"><h2>Eerst een rustdag</h2>${seg(Object.entries(REST_OPT).map(([k, v]) => [k, v[0]]), plan.rest || 'rust', 'rest', 0)}<div class="help">${REST_OPT[plan.rest || 'rust'][1]} De stamina hieronder telt dat al mee (+${Math.round(restGain())}, tot 100).</div></div>`;
  h += `<div class="card"><h2>Formatie</h2>${formationHtml(ctx)}</div>`;
  h += `<div class="row between mb8"><span class="sub-h m0">Opstelling</span><span class="mut">Tik op een renner om zijn rol te kiezen</span></div>${statLegend()}<div class="roster">${t.riders.map(r => riderRow(r, R[r.id] || {}, ctx)).join('')}</div>`;
  h += `</div><div class="plan-side">${assistantCard(up, fam)}${tacticsHtml(ctx)}</div></div>`;
  return h;
}

// ---------- reactielijst in een venster ----------
// v17: de ploeglijst 'niet laten wegrijden' gebruikt hetzelfde venster (id -1)
const blockHolder = () => ({ get react() { return PLAN.block || []; }, set react(v) { PLAN.block = v; }, get rf() { return PLAN.brf ||= { gc: [true, 3], green: [false, 40], kom: [false, 20] }; }, role: 'block' });
const holder = id => +id === -1 ? blockHolder() : PLAN.roles[id];
function reactSheetHtml(r, x) {
  const n = (x.react || []).length, rf = x.rf, B = x.role === 'block';
  const box = (k, label, unit) => `<label><input type="checkbox" data-rfon="${r.id}:${k}"${rf[k][0] ? ' checked' : ''}> ${label} binnen <input type="number" min="0" data-rfv="${r.id}:${k}" value="${rf[k][1]}"> ${unit}</label>`;
  const others = G.teams.flatMap(t => t.idx === G.human ? [] : t.riders.filter(o => !o.out));
  const lead = Math.min(...G.teams.flatMap(t => t.riders.filter(o => !o.out)).map(o => o.gcTime));
  const sorters = { gc: (a, b) => a.gcTime - b.gcTime, green: (a, b) => b.green - a.green, kom: (a, b) => b.kom - a.kom, wins: (a, b) => b.stageWins - a.stageWins || a.gcTime - b.gcTime };
  const sel = new Set(x.react || []);
  const list = others.slice().sort((a, b) => (sel.has(b.id) - sel.has(a.id)) || sorters[REACT_SORT](a, b));
  return `<div class="sheet-bg" id="sheetBg"><div class="sheet" role="dialog" aria-label="Reactielijst"><div class="sheet-h"><div><div class="eyebrow">${B ? 'Niet laten wegrijden' : 'Reactielijst'}</div><h2 class="m0">${B ? esc(me().name) : esc(r.name)} <span class="mut">${B ? 'houdt ' + n + ' renner' + (n === 1 ? '' : 's') + ' tegen' : 'reageert op ' + n}</span></h2></div><button class="sec icon" id="sheetClose" aria-label="Sluiten">✕</button></div>
    <div class="sheet-b"><div class="mut mb8">${B ? 'Probeert iemand van deze lijst in de vlucht te gaan, dan werken je knechten om hem tegen te houden, te beginnen bij de laatste knecht in de rij. Dat kost alleen kracht als hij het echt probeert. Filters vullen de lijst (vergeleken met je beste renner); daarna kan je zelf aan- of uitvinken.' : 'Filters vullen de lijst; daarna kan je zelf aan- of uitvinken. Wie op de lijst staat en aanvalt, wordt gevolgd.'}</div><div class="filters">${box('gc', 'Klassementsman (top 15)', 'min')}${box('green', 'Groen', 'ptn')}${box('kom', 'Bollen', 'ptn')}</div>
    <div class="row between mb8"><button class="sec sm" data-rfapply="${r.id}">Filters toepassen</button><div class="row"><span class="mut">Sorteer</span>${seg([['gc', 'Geel'], ['green', 'Groen'], ['kom', 'Bollen'], ['wins', 'Ritzeges']], REACT_SORT, 'rsort', r.id)}<button class="ghost sm" data-rclear="${r.id}">Niemand</button></div></div>
    <div class="scroll"><table><tr><th></th><th>Renner</th><th>Ploeg</th><th class="n">Geel</th><th class="n">Groen</th><th class="n">Bol</th><th class="n">Rit</th></tr>` + list.map(o => `<tr class="pointer" data-rrow="${r.id}:${o.id}"><td><input type="checkbox" data-rpick="${r.id}:${o.id}"${sel.has(o.id) ? ' checked' : ''}></td><td><b>${esc(o.name)}</b></td><td class="mut">${teamTag(o.teamIdx)}</td><td class="n">${o.gcTime - lead > 0 ? '+' + fmtT(o.gcTime - lead) : '–'}</td><td class="n">${o.green || ''}</td><td class="n">${o.kom || ''}</td><td class="n">${o.stageWins || ''}</td></tr>`).join('') + `</table></div></div>
    <div class="sheet-f"><button id="sheetDone"><span class="btn-label">Klaar</span></button></div></div></div>`;
}
function renderSheet() {
  let host = $('sheetHost');
  const x = OPEN_REACT && PLAN && holder(OPEN_REACT);
  if (!x || TAB !== 'plan' || !(ATK_ROLES.includes(x.role) || x.role === 'block' || (V17() && x.role === 'knecht'))) { if (host) host.remove(); OPEN_REACT = null; document.body.style.overflow = ''; return; }
  const keep = host && host.querySelector('.sheet-b') ? host.querySelector('.sheet-b').scrollTop : 0;
  if (!host) { host = document.createElement('div'); host.id = 'sheetHost'; document.body.appendChild(host); }
  host.innerHTML = reactSheetHtml(G.byId[OPEN_REACT] || { id: -1, name: '' }, x);
  if (keep) { host.querySelector('.sheet-b').scrollTop = keep; host.querySelector('.sheet').style.animation = 'none'; host.querySelector('.sheet-bg').style.animation = 'none'; }
  document.body.style.overflow = 'hidden';
  const R = new Proxy({}, { get: (o, id) => holder(id) }), rk = v => v.split(':');
  const again = () => { renderSheet(); if (typeof planChanged === 'function') planChanged(); };
  const close = () => { OPEN_REACT = null; renderSheet(); rerender(); };
  $('sheetClose').onclick = close; $('sheetDone').onclick = close;
  $('sheetBg').onclick = e => { if (e.target.id === 'sheetBg') close(); };
  host.querySelectorAll('[data-rfon]').forEach(el => el.onchange = () => { const [id, k] = rk(el.dataset.rfon); R[id].rf[k][0] = el.checked; });
  host.querySelectorAll('[data-rfv]').forEach(el => el.onchange = () => { const [id, k] = rk(el.dataset.rfv); R[id].rf[k][1] = Math.max(0, +el.value || 0); });
  host.querySelectorAll('[data-rfapply]').forEach(el => el.onclick = () => { applyRF(+el.dataset.rfapply, R[el.dataset.rfapply]); again(); });
  host.querySelectorAll('[data-rsort]').forEach(el => el.onclick = () => { REACT_SORT = el.dataset.v; renderSheet(); });
  host.querySelectorAll('[data-rclear]').forEach(el => el.onclick = () => { R[el.dataset.rclear].react = []; again(); });
  host.querySelectorAll('[data-rrow]').forEach(tr => tr.onclick = e => {
    const [id, o] = rk(tr.dataset.rrow).map(Number), x = R[id], cb = tr.querySelector('input');
    if (e.target !== cb) cb.checked = !cb.checked;
    x.react = cb.checked ? (x.react || []).filter(z => z !== o).concat(o) : (x.react || []).filter(z => z !== o);
    host.querySelector('.sheet-h .mut').textContent = x.role === 'block' ? 'houdt ' + x.react.length + ' renner' + (x.react.length === 1 ? '' : 's') + ' tegen' : 'reageert op ' + x.react.length;
    if (typeof planChanged === 'function') planChanged();
  });
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && OPEN_REACT) { OPEN_REACT = null; renderSheet(); rerender(); } });

// ---------- het rit-scherm: tabs ----------
function renderStagePlan() {
  const up = upcomingStage(G); const s = up.stage;
  if (TAB === 'res' && !LASTLOG) TAB = 'plan';
  const tabs = [['info', 'Rit'], ['pred', 'Voorspelling'], ['plan', 'Plan'], ['stand', 'Klassementen']];
  if (seasonOf(ONLINE.state.comp) > 1) tabs.push(['hist', 'Historiek']);
  if (LASTLOG) tabs.unshift(['res', 'Uitslagen']);
  stopLive();
  if (LASTLOG && RES_FOR !== LASTLOG.no) { RES_FOR = LASTLOG.no; RES_STAGE = null; }
  const shownLog = (RES_STAGE && G.stages.find(x => !x.rest && x.no === RES_STAGE)) || LASTLOG;
  const liveNow = TAB === 'res' && LASTLOG && shownLog === LASTLOG && !liveSeen(LASTLOG);
  const ridden = G.stages.filter(x => !x.rest);
  const resPick = `<select id="resPick">${ridden.slice().reverse().map(x => `<option value="${x.no}"${x === shownLog ? ' selected' : ''}>Rit ${x.no} · ${SUB_NAME[x.sub]}</option>`).join('')}</select>`;
  let body = '';
  if (TAB === 'res') body = liveNow ? liveHtml(LASTLOG) : `<div class="row mb12"><span class="mut">Uitslag van</span>${resPick}${shownLog === LASTLOG ? '<button class="sec sm" id="liveAgain"><span class="btn-label">▶ Rit opnieuw bekijken</span></button>' : ''}</div>` + stageResultHtml(shownLog) + (ONLINE.state.myReady ? '' : `<div class="nextcta"><div><small>Volgende</small><b>${up.restBefore ? 'Rustdag, dan ' : ''}Etappe ${up.no} · ${SUB_NAME[up.stage.type]}</b></div><button id="toPlan"><span class="btn-label">Etappe ${up.no} plannen <span class="arrow">→</span></span></button></div>`);
  else if (TAB === 'info') body = stageInfoHtml(up);
  else if (TAB === 'pred') body = predictionHtml(up);
  else if (TAB === 'stand') body = standingsHtml() + tempoCardHtml() + exportCardHtml();
  else if (TAB === 'hist') body = histHtml(loadHist(ONLINE.state.comp.id, renderStagePlan));
  else body = planHtml(up);
  const tabChanged = LASTTAB !== TAB; LASTTAB = TAB;
  paint(statusBarHtml(up) + `<nav class="tabs">${tabs.map(([k, l]) => `<button class="tab${TAB === k ? ' on' : ''}" data-tab="${k}">${l}</button>`).join('')}</nav><div class="${tabChanged ? 'tabpane' : ''}">${body}</div>`, 'tour' + up.no);
  qa('[data-tab]').forEach(b => b.onclick = () => { TAB = b.dataset.tab; OPEN_REACT = null; renderStagePlan(); window.scrollTo(0, 0); });
  bindGcFull(() => { renderStagePlan(); });
  bindTempoCard(); bindExport();
  if ($('toPlan')) $('toPlan').onclick = () => { TAB = 'plan'; OPEN_REACT = null; renderStagePlan(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  { const tb = document.querySelector('.tabs'), on = document.querySelector('.tab.on'); if (tb && on) tb.scrollLeft = on.offsetLeft - (tb.clientWidth - on.offsetWidth) / 2; }
  bindStatusBar();
  if (TAB === 'plan') bindPlan();
  renderSheet();
  if (JUST_OPENED) { const el = document.querySelector(`[data-rr="${JUST_OPENED}"]`); JUST_OPENED = null; if (el) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('open'))); }
  if (liveNow) runLive(LASTLOG, () => { markLiveSeen(LASTLOG); if (TAB === 'res') renderStagePlan(); });
  if ($('resPick')) $('resPick').onchange = e => { RES_STAGE = +e.target.value; RES_SORT = 'pos'; renderStagePlan(); };
  if ($('liveAgain')) $('liveAgain').onclick = () => { delete LIVE.seen[liveKey(LASTLOG)]; try { localStorage.removeItem('wm-live-' + liveKey(LASTLOG)); } catch (e) { } renderStagePlan(); };
}
function bindPlan() {
  const plan = PLAN, R = plan.roles, locked = isLocked();
  if (locked) return;
  const changed = () => { rerender(); if (typeof planChanged === 'function') planChanged(); };
  const redraw = () => { normalize(PLAN); changed(); };
  const val = el => el.dataset.v;
  qa('[data-open]').forEach(el => el.onclick = e => { if (e.target.closest('.gelbtn')) return; const id = +el.dataset.open; OPEN_RIDER = OPEN_RIDER === id ? null : id; JUST_OPENED = OPEN_RIDER; rerender(); });
  qa('[data-setrole]').forEach(el => el.onclick = () => {
    const v = el.dataset.setrole, i = v.indexOf(':'), id = +v.slice(0, i), [role, goal] = v.slice(i + 1).split(':');
    const old = R[id] || {};
    R[id] = role === 'defend' ? { role: 'grup', defend: goal, protect: null, pos: 0 } : { role, goal: goal || null, protect: null, pos: 0, atk: old.atk, rf: old.rf, react: old.react };
    redraw();
  });
  qa('[data-fallback]').forEach(el => el.onclick = () => { const x = R[+el.dataset.fallback], v = val(el); if (v === 'grup') { x.role = 'grup'; x.protect = null; } else { x.role = 'knecht'; x.protect = v[0] === 'k' ? +v.slice(1) : null; x.pos = 99; } redraw(); });
  qa('[data-prot]').forEach(el => el.onclick = () => { const x = R[+el.dataset.prot]; x.protect = val(el) ? +val(el) : null; x.pos = 99; redraw(); });
  const move = (id, d) => { const x = R[id]; const list = Object.values(R).filter(y => y.role === 'knecht' && y.protect === x.protect).sort((a, b) => a.pos - b.pos); const i = list.indexOf(x), j = i + d; if (j < 0 || j >= list.length) return; [list[i].pos, list[j].pos] = [list[j].pos, list[i].pos]; redraw(); };
  qa('[data-up]').forEach(b => b.onclick = () => move(+b.dataset.up, -1));
  qa('[data-down]').forEach(b => b.onclick = () => move(+b.dataset.down, 1));
  qa('[data-gel]').forEach(el => el.onclick = e => { e.stopPropagation(); const id = +el.dataset.gel; plan.gels = plan.gels.includes(id) ? plan.gels.filter(x => x !== id) : plan.gels.concat(id); changed(); });
  qa('[data-atk]').forEach(el => el.onclick = () => { R[+el.dataset.atk].atk = val(el); changed(); });
  qa('[data-miss]').forEach(el => el.onclick = () => { R[+el.dataset.miss].fallback = val(el); redraw(); });
  qa('[data-vprot]').forEach(el => el.onclick = () => { R[+el.dataset.vprot].vprotect = val(el) ? +val(el) : null; normalize(plan); redraw(); });
  qa('[data-ropen]').forEach(el => el.onclick = () => { OPEN_REACT = +el.dataset.ropen; renderSheet(); });
  qa('[data-vf]').forEach(el => el.onchange = () => { const x = R[+el.dataset.vf]; x.vf = el.checked; if (x.vf && !(x.react || []).length) applyRF(+el.dataset.vf, x); redraw(); });
  qa('[data-race]').forEach(el => el.onclick = () => { plan.race = val(el); changed(); });
  qa('[data-rest]').forEach(el => el.onclick = () => { plan.rest = val(el); changed(); });
  qa('[data-tyres]').forEach(el => el.onclick = () => { plan.tyres = val(el); changed(); });
  if ($('letwork')) $('letwork').onchange = e => { plan.work = e.target.checked ? 'let' : 'auto'; changed(); };
  if ($('front')) $('front').onchange = e => { plan.front = e.target.checked; changed(); };
  qa('[data-tpl]').forEach(b => b.onclick = () => { PLAN = template(b.dataset.tpl); changed(); if (typeof toast === 'function') toast(b.dataset.tpl === 'ai' ? 'Voorstel van je assistent overgenomen' : 'Opstelling aangepast'); });
  if ($('btnPrev')) $('btnPrev').onclick = () => { PLAN = normalize({ roles: JSON.parse(JSON.stringify(PREV.roles)), gels: [], work: PREV.work, ...dayKeep() }); changed(); };
}

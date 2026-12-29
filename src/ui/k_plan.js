// rollen en hun naam hangen af van het type rit
// "Bollentrui verdedigen" kan alleen als jouw ploeg de bollentrui heeft
function canDefendKom() { const cl = G && classificationsFor(); const lead = cl && cl.kom[0]; return !!(lead && lead.kom > 0 && lead.teamIdx === G.human); }
function roleOptions(fam) {
  if (fam === 'TT') return [['kopman', 'Voluit'], ['grup', 'Rustig (sparen)']];
  return [['kopman', fam === 'F' ? 'Sprint voor de zege' : 'Kopman'], ['knecht', 'Knecht'], ['shadow', 'Schaduwkopman'], ['vrij', 'Vrijbuiter'],
    ['vlucht', 'Vlucht (voor de rit)'], ['vlucht:kom', 'Vlucht – bergpunten'], ['vlucht:green', 'Vlucht – sprintpunten'], ...(canDefendKom() ? [['defend:kom', 'Bollentrui verdedigen']] : []), ['beschermd', 'Beschermd in het peloton'], ['grup', 'Groupetto (sparen)']];
}
const ROLE_HELP = {
  kopman: 'Rijdt voor de uitslag of het klassement. Knechten kunnen hem helpen.',
  knecht: 'Werkt voor een kopman. Nr 1 is de laatste man; zonder kopman rijdt hij gewoon mee. Komt hij uit dezelfde echte ploeg als zijn kopman (🤝), dan helpt hij beter.',
  shadow: 'Helpt de kopman als het nodig is, maar rijdt zijn eigen kans als dat kan.', // (v12: zie ROLE_HELP_V12)
  vrij: 'Geen knecht en geen vlucht: valt op het juiste moment aan in de finale.',
  vlucht: 'Probeert mee te gaan in de vroege vlucht voor de ritzege. Kost veel stamina.',
  'vlucht:kom': 'Gaat in de vlucht voor de bergpunten onderweg.',
  'vlucht:green': 'Gaat in de vlucht voor de tussensprint.',
  'defend:kom': 'Springt alleen mee in de vlucht als daar iemand zit die jullie bollentrui bedreigt. Anders doet hij zijn reserverol.',
  grup: 'Spaart zich. In de bergen met risico op buiten tijd; een ploegmaat kan helpen.',
  beschermd: 'Zit vooraan genoeg om uit valpartijen en waaiers te blijven, maar geeft geen trap te veel. Kost weinig stamina en rijdt niet voor de uitslag. Ideaal voor je klassementsman in een vlakke rit.'
};
const WORK_HELP = { auto: 'De ploeg beslist zelf: werken als we er belang bij hebben.', let: 'Niet werken: de vlucht mag gaan.', control: 'Tempo rijden zodat de vlucht niet gevaarlijk veel tijd pakt. Kost de knechten wat stamina.', chase: 'Voluit jagen om de vlucht terug te halen. Kost de knechten veel stamina.' };
// aanvalsmoment en reactielijst
const ATK_ROLES = ['kopman', 'vrij', 'shadow', 'vlucht'];
// v5: aanvallen op een punt van het parcours. Oude competities (tot v4) houden de vaste momenten.
// stamina zoals hij aan de start staat: na een rustdag komt er nog +20 bij (verkennen of een aanval voorbereiden: +12), tot 100
function restGain() { const up = typeof upcomingStage === 'function' && G ? upcomingStage(G) : null; if (!up || !up.restBefore) return 0; const ch = (PLAN && PLAN.rest) || 'rust'; return G.cfg.recoveryRestDay * ((G.cfg.rest && G.cfg.rest[ch] && G.cfg.rest[ch].rec) || 1); }
const stamOf = r => Math.min(100, r.stamina + restGain());
// v12: de schaduwkopman en de beschermde kopman werken nu echt zo
const ROLE_HELP_V12 = { shadow: 'Rijdt mee als laatste helper van je kopman in de finale (dat kost hem een beetje van zijn eigen kans). Valt je kopman weg door een val, pech of de tweede waaier, dan rijden je knechten voortaan voor hem.', beschermd: 'Zit vooraan genoeg om uit valpartijen en waaiers te blijven, maar geeft geen trap te veel. Zet er knechten bij (bij die knechten: Werkt voor) voor extra bescherming: minder kans op een val of de tweede waaier, en minder tijdverlies als het toch misgaat (tot 3 knechten).' };
const V13 = () => { const e = typeof ONLINE !== 'undefined' && ONLINE.state && ONLINE.state.comp && (ONLINE.state.comp.settings || {}).engine; return !e || +String(e).slice(1) >= 13; };
const V17 = () => { const e = typeof ONLINE !== 'undefined' && ONLINE.state && ONLINE.state.comp && (ONLINE.state.comp.settings || {}).engine; return !e || +String(e).slice(1) >= 17; };
const V16 = () => { const e = typeof ONLINE !== 'undefined' && ONLINE.state && ONLINE.state.comp && (ONLINE.state.comp.settings || {}).engine; return !e || +String(e).slice(1) >= 16; };
const V12 = () => { const e = typeof ONLINE !== 'undefined' && ONLINE.state && ONLINE.state.comp && (ONLINE.state.comp.settings || {}).engine; return !e || +String(e).slice(1) >= 12; };
const V9 = () => { const e = typeof ONLINE !== 'undefined' && ONLINE.state && ONLINE.state.comp && (ONLINE.state.comp.settings || {}).engine; return !e || +String(e).slice(1) >= 9; };
const V5 = () => { const e = typeof ONLINE !== 'undefined' && ONLINE.state && ONLINE.state.comp && (ONLINE.state.comp.settings || {}).engine; return !e || +String(e).slice(1) >= 5; };
const CATW = c => c === 'HC' ? 'buiten categorie' : 'cat. ' + c;
// wat er na het aanvalspunt nog komt, in gewone woorden
function restTxt(stage, at) {
  const km = stage.km || 180, R = Math.round(km - at);
  const cl = (stage.climbKm || []).map((k, i) => ({ k, cat: stage.climbs[i] })).filter(c => c.k > at + 0.5).sort((a, b) => a.k - b.k);
  if (!cl.length) return `Nog ${R} km, zonder klim: vlak tot de meet.`;
  const end = Math.round(km - cl[cl.length - 1].k);
  return `Nog ${R} km met ${cl.length === 1 ? 'één klim' : cl.length + ' klimmen'} (${cl.map(c => CATW(c.cat)).join(', ')})` + (end <= 1 ? ', aankomst bergop.' : `, daarna afdaling en ${end} km tot de meet.`);
}
function atkLabel(pt, stage) {
  const km = stage.km || 180, rest = Math.round(km - pt.at), fin = attackPoints(stage).some(x => x.kind === 'fin');
  switch (pt.kind) {
    case 'geen': return [fin ? 'Niet aanvallen, volgen' : 'Wachten en sprinten', fin ? 'reageren op de rest' : 'uit de groep'];
    case 'climb': { const ce = climbAt(stage, pt.top); return [`Klim ${CATW(pt.cat)}`, `km ${pt.top}${ce ? ' · ' + climbTxt(ce) : ''} · nog ${rest} km`]; }
    case 'fin': return ['Op de slotklim', `aankomst bergop · ${CATW(pt.cat)}`];
    case 'descent': return [`Afdaling na ${CATW(pt.cat)}`, `nog ${rest} km`];
    case 'flat': return ['Van ver', `op ${rest} km van de meet`];
    case 'laatste': return ['Laatste kilometers', 'punch of lange sprint'];
  }
  return [pt.id, ''];
}
function atkHelpV5(pt, stage) {
  const base = { geen: 'Valt zelf niet aan. Reageert alleen op renners uit zijn reactielijst en spaart zo kracht.', climb: 'Aanvallen op deze klim. Lukt het, dan moet hij alles wat nog komt alleen of met een klein groepje rijden.', fin: 'Man tegen man naar de meet: de beste klimmer met de meeste kracht over wint meestal.', descent: 'Wegrijden in de afdaling: de anderen zijn net over de top en moeten zich herpakken. Daarna telt vooral tempo op het vlakke.', flat: 'Een aanval van ver: de anderen moeten beslissen of ze erachter gaan. Wie ver in het klassement staat, krijgt vaak ruimte.', laatste: 'Een late uitval of lange sprint: weinig risico, weinig winst. Goed voor punchers.' }[pt.kind] || '';
  return pt.kind === 'geen' || pt.kind === 'laatste' ? base : base + ' ' + restTxt(stage, pt.at);
}
// assistent: kans en verwachte winst per aanvalspunt voor een renner
function atkOdds(r, stage) {
  if (!V5() || !r || FAM[stage.type] === 'F' || FAM[stage.type] === 'TT') return null;
  try { const o = {}; attackOptions(r, stage, G.state, stage.type).forEach(x => o[x.id] = x); return o; } catch (e) { return null; }
}
const chanceWord = p => p < 0.12 ? 'kleine kans' : p < 0.3 ? 'redelijke kans' : p < 0.5 ? 'goede kans' : 'grote kans';
function bestAtk(odds) { let b = 'geen', ev = 0.001; Object.values(odds || {}).forEach(x => { if (x.ev > ev) { ev = x.ev; b = x.id; } }); return b; }
function atkWhy(x, r) {
  if (!x) return '';
  const c = x.c, w = [];
  w.push(c.rel >= 1.02 ? 'is op wat nog komt sterker dan de rest' : c.rel >= 0.97 ? 'is op wat nog komt even sterk als de besten' : 'er zitten sterkere renners in de groep voor wat nog komt');
  if (c.chase >= 2) w.push(`${c.chase} ploegen hebben er belang bij om te jagen`); else if (c.chase === 0) w.push('weinig ploegen zullen jagen');
  if (r.stamina < 50) w.push('hij is moe');
  return `Assistent: ${chanceWord(x.p)} (${Math.round(x.p * 100)}%), ${w.join(', ')}.`;
}
function atkOptions(sub, role, stage) {
  const fam = FAM[sub];
  if (fam === 'TT') return [];
  if (fam !== 'F' && V5()) {
    stage = stage || upcomingStage(G).stage;
    const o = attackPoints(stage).map(pt => [pt.id, ...atkLabel(pt, stage)]);
    return role === 'vrij' ? o.concat([['vrij', 'Vrij', 'hij kiest zelf']]) : o;
  }
  if (fam === 'F') return [['geen', 'Sprinten uit het wiel'], ['slot', 'Lange sprint aangaan'], ['laatste', 'Aanvallen vlak voor de sprint']].concat(role === 'vrij' ? [['vrij', 'Vrij: hij kiest zelf']] : []);
  const k = fam === 'M' ? 'klim' : fam === 'C' ? 'kasseistrook' : 'helling';
  const o = [['geen', 'Niet aanvallen, volgen'], ['eerste', `Op de eerste ${k} (schiften)`], ['voorlaatste', `Op de voorlaatste ${k}`], ['slot', fam === 'M' ? 'Op de slotklim' : fam === 'C' ? 'In de finale' : 'Op de laatste helling'], ['laatste', 'In de laatste kilometers']];
  return role === 'vrij' ? o.concat([['vrij', 'Vrij: hij kiest zelf']]) : o;
}
const ATK_HELP = {
  geen: 'Valt zelf niet aan. Reageert alleen op renners uit zijn reactielijst, en spaart zo kracht.',
  eerste: 'Een lange aanval: lukt zelden, maar levert veel op als niemand reageert of de achtervolging stokt. Kost veel stamina.',
  voorlaatste: 'Vroeg genoeg om een gat te slaan, laat genoeg om het vol te houden. Een ploegmaat in de vlucht kan helpen.',
  slot: 'De klassieke aanval in de finale. Minder winst, maar meer kans dat het lukt.',
  laatste: 'Laat aanvallen of sprinten: weinig risico, weinig winst.',
  vrij: 'De renner kiest zelf een moment in de finale, met wat toeval.'
};
const RACE_OPT = fam => [['rustig', 'Rustig tot de finale'], ['tempo', 'Tempo maken'], ['hard_laat', 'Hard maken in de finale'], ['hard_vroeg', fam === 'M' ? 'Hard maken vanaf de eerste klim' : fam === 'C' ? 'Hard maken vanaf de eerste kasseistrook' : 'Hard maken vanaf de eerste helling']];
const RACE_HELP = { rustig: 'Je ploeg rijdt niet op kop. Spaart de knechten.', tempo: 'Je knechten houden het tempo hoog. De rit wordt iets zwaarder voor iedereen.', hard_laat: 'Je knechten maken de finale hard. Zwakkere klimmers en knechten van andere ploegen lossen eerder.', hard_vroeg: 'Je ploeg maakt de koers van ver hard. Kost je knechten veel, maar de rit wordt zwaar voor iedereen en kopmannen raken eerder geïsoleerd.' };
// standaard reactiefilters
const defRF = (role, fam) => role === 'knecht' ? { gc: [true, 3], green: [fam === 'F' || fam === 'H', 40], kom: [fam === 'M', 20] } : ({ gc: [role === 'kopman' && fam !== 'F', 4], green: [false, 50], kom: [false, 20] });
// v17: referentie voor de ploeglijst 'niet laten wegrijden': de beste renner van de ploeg in elk klassement
const teamRef = () => { const rs = me().riders.filter(o => !o.out); return { gcTime: Math.min(...rs.map(o => o.gcTime)), green: Math.max(0, ...rs.map(o => o.green)), kom: Math.max(0, ...rs.map(o => o.kom)) }; };
function applyRF(rid, x) {
  const r = rid === -1 ? teamRef() : G.byId[rid], rf = x.rf;
  const others = G.teams.flatMap(t => t.idx === G.human ? [] : t.riders.filter(o => !o.out));
  const gcMan = o => G.state.gcTop && G.state.gcTop.size ? G.state.gcTop.has(o.id) : o.st.GC > 0.85; // zoals de AI: alleen echte klassementsmannen
  x.react = others.filter(o => (rf.gc[0] && gcMan(o) && Math.abs(o.gcTime - r.gcTime) <= rf.gc[1] * 60) || (rf.green[0] && o.green > 0 && Math.abs(o.green - r.green) <= rf.green[1]) || (rf.kom[0] && o.kom > 0 && Math.abs(o.kom - r.kom) <= rf.kom[1])).map(o => o.id);
}
const REST_OPT = { rust: ['Volledig rusten', 'Iedereen recupereert de volle 20 stamina.'], verken: ['Volgende rit verkennen', 'Maar 12 stamina terug, maar je kopmannen en schaduwkopmannen rijden de volgende rit 3% sterker (niet in een vlakke rit).'], aanval: ['Aanval voorbereiden', 'Maar 12 stamina terug, maar je vluchters raken de volgende rit veel makkelijker mee in de vlucht.'] };
const weatherTxt = w => !w ? '' : [w.wind ? 'zijwind' : '', w.rain ? 'regen' : ''].filter(Boolean).join(' en ') || 'droog en windstil';
const dayKeep = () => PLAN ? { front: PLAN.front, tyres: PLAN.tyres, rest: PLAN.rest, race: PLAN.race } : {};
function roleKey(x) { return x.defend ? 'defend:' + x.defend : x.role === 'vlucht' && x.goal ? 'vlucht:' + x.goal : x.role; }
function roleLabel(role, goal, fam) {
  const key = role === 'vlucht' && goal ? 'vlucht:' + goal : role;
  const o = roleOptions(fam).find(x => x[0] === key); return o ? o[1].replace(' (voor de rit)', '') : (ROLE[role] || role);
}
// het voorstel van de assistent wordt één keer per rit gemaakt (zodat kijken de koers niet verandert)
let SUGG = null;
function suggestion() {
  const no = upcomingStage(G).no;
  if (!SUGG || SUGG.no !== no || SUGG.g !== G) SUGG = { no, g: G, plan: aiSuggestionRaw() };
  const c = JSON.parse(JSON.stringify(SUGG.plan)); c.work = PLAN ? PLAN.work : c.work; Object.assign(c, dayKeep(), { race: SUGG.plan.race }); return c;
}
const aiSuggestion = () => suggestion();
function aiSuggestionRaw() {
  const up = upcomingStage(G); const fam = FAM[up.stage.type];
  const t = me(); const saved = t.goals;
  const core = teamCore(t);
  t.goals = { gc: !!core.leader && core.leader.st.GC > 0.85, green: !!core.sprinter && core.sprinter.st.SPR > 0.85, kom: !!core.climber && core.climber.st.CLB > 0.9, gcPlace: false };
  TERRAIN = hillyOf(up.stage); G.state.subNow = up.stage.type; // zelfde terreininschatting als in de koers
  const roles = planTeam(t, fam, up.no, G.state, G.cfg);
  t.goals = saved;
  // de assistent kiest ook aanvalsmomenten en een koersplan, op basis van hoe sterk onze kopmannen zijn op dit terrein
  const rank = favRank(up.stage);
  let race = 'rustig';
  // niemand om voor te rijden? dan gaat onze beste renner op dit terrein zijn kans in de finale, of in de vlucht
  const alive = t.riders.filter(r => !r.out);
  if (fam !== 'TT' && !alive.some(r => ['kopman', 'vrij', 'vlucht', 'shadow'].includes(roles[r.id].role))) {
    const best = alive.filter(r => roles[r.id].role !== 'grup' && r.stamina > 40).sort((a, b) => rank.indexOf(a.id) - rank.indexOf(b.id))[0];
    if (best) roles[best.id] = rank.indexOf(best.id) < 15 ? { role: 'vrij' } : { role: 'vlucht' };
    if (fam === 'M') alive.forEach(r => { if (roles[r.id].role === 'knecht' && !roles[r.id].protect) roles[r.id] = { role: 'grup' }; });
  }
  Object.entries(roles).forEach(([id, x]) => {
    if (!ATK_ROLES.includes(x.role) || fam === 'TT') return;
    const rk = rank.indexOf(+id) + 1;
    x.atk = fam !== 'F' && fam !== 'TT' && V5() ? bestAtk(atkOdds(G.byId[+id], up.stage)) : fam === 'F' ? 'geen' : rk && rk <= 3 ? 'slot' : rk && rk <= 12 ? 'voorlaatste' : x.role === 'vlucht' ? 'slot' : 'geen';
    if (x.role === 'kopman' && rk && rk <= 2 && (fam === 'M' || up.stage.type === 'HU' || (fam === 'H' && hillyOf(up.stage) > 0.6))) race = 'hard_laat';
  });
  return normalize({ roles, gels: [], work: PLAN ? PLAN.work : 'auto', ...dayKeep(), race });
}
// kanshebbers voor een rit: sterkte op dit terrein × vorm (stamina)
function favRank(stage) {
  TERRAIN = hillyOf(stage);
  const all = G.teams.flatMap(t => t.riders.filter(r => !r.out));
  return all.map(r => [r.id, basePerf(r, stage.type) * staminaMult(r.stamina)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
function normalize(plan) {
  const fam = FAM[upcomingStage(G).stage.type];
  const R = plan.roles;
  me().riders.forEach(r => { if (!R[r.id]) R[r.id] = { role: fam === 'TT' ? 'grup' : 'knecht' }; });
  if (!canDefendKom()) Object.values(R).forEach(x => { if (x.defend) x.defend = null; }); // geen bollentrui, niets te verdedigen
  Object.values(R).forEach(x => { if (V17() && x.role === 'knecht' && !x.rf) x.rf = defRF('knecht', fam); if (x.vf && (fam === 'TT' || x.role === 'vlucht' || x.role === 'grup' || x.role === 'beschermd')) x.vf = false; }); // v17
  Object.entries(R).forEach(([id, x]) => { if (fam !== 'TT' && ATK_ROLES.includes(x.role)) { if (!x.atk || !atkOptions(upcomingStage(G).stage.type, x.role).some(o => o[0] === x.atk)) x.atk = 'geen'; if (!x.rf) x.rf = defRF(x.role, fam); if (!x.react) applyRF(+id, x); } });
  Object.values(R).forEach(x => { if (fam === 'TT') { if (x.role !== 'kopman') x.role = 'grup'; x.protect = null; x.goal = null; x.defend = null; } if (x.role !== 'vlucht') x.goal = null; if (x.defend && x.role !== 'knecht' && x.role !== 'grup') x.defend = null; });
  Object.entries(R).forEach(([id, x]) => {
    if (x.role === 'knecht' && x.protect && (!R[x.protect] || !(R[x.protect].role === 'kopman' || (V12() && R[x.protect].role === 'beschermd') || (V16() && R[x.protect].role === 'vlucht')))) x.protect = null; // v12: ook een beschermde kopman; v16: ook een vluchter (als hij de vlucht mist)
    if (x.vprotect && (x.role !== 'vlucht' || !V16() || !R[x.vprotect] || R[x.vprotect].role !== 'vlucht' || +x.vprotect === +id || R[x.vprotect].vprotect)) x.vprotect = null; // v16: knecht in de vlucht (geen ketting van knechten)
    if (x.role === 'grup' && x.protect && (!R[x.protect] || R[x.protect].role !== 'grup' || +x.protect === +id)) x.protect = null;
    if (x.role !== 'knecht' && x.role !== 'grup') x.protect = null;
  });
  const groups = {};
  Object.entries(R).forEach(([id, x]) => { if (x.role === 'knecht' && x.protect) (groups[x.protect] ||= []).push(x); });
  Object.values(groups).forEach(list => list.sort((a, b) => (a.pos || 99) - (b.pos || 99)).forEach((x, i) => x.pos = i + 1));
  Object.values(R).forEach(x => { if (!(x.role === 'knecht' && x.protect)) x.pos = 0; });
  return plan;
}
// snelle sjablonen voor de opstelling
function template(kind) {
  if (kind === 'ai') return aiSuggestion();
  const alive = me().riders.filter(r => !r.out), roles = {};
  const by = f => alive.slice().sort((a, b) => f(b) - f(a));
  alive.forEach(r => roles[r.id] = { role: 'knecht' });
  const st = r => r.stamina / 100;
  const leader = by(r => r.st.GC * 0.6 + r.st.CLB * 0.4)[0], sprinter = by(r => r.st.SPR)[0];
  const free = r => r && roles[r.id].role === 'knecht' && !roles[r.id].protect;
  const prot = (lead, k, f) => { roles[lead.id] = { role: 'kopman' }; by(f).filter(r => r !== lead && free(r)).slice(0, k).forEach((h, i) => roles[h.id] = { role: 'knecht', protect: lead.id, pos: i + 1 }); };
  if (kind === 'sprint') { prot(sprinter, 3, r => (r.st.SPR + r.st.CLS) * st(r)); if (leader !== sprinter) prot(leader, 1, r => r.st.CLS * st(r)); }
  if (kind === 'berg') { prot(leader, 4, r => r.st.CLB * st(r)); if (sprinter !== leader && free(sprinter)) { roles[sprinter.id] = { role: 'grup' }; } }
  if (kind === 'aanval') {
    prot(leader, 2, r => r.st.CLB * st(r));
    by(r => (0.4 * r.st.CLS + 0.3 * r.st.HIL + 0.3 * r.st.TT + 0.3 * r.st.CLB) * st(r)).filter(free).slice(0, 2).forEach(r => roles[r.id] = { role: 'vlucht' });
    by(r => r.st.HIL * st(r)).filter(free).slice(0, 1).forEach(r => roles[r.id] = { role: 'vrij' });
  }
  if (kind === 'sparen') { prot(leader, 2, r => r.st.CLB * st(r)); alive.forEach(r => { if (free(r)) roles[r.id] = { role: 'grup' }; }); }
  if (kind === 'ttall') alive.forEach(r => roles[r.id] = { role: 'kopman' });
  if (kind === 'ttgc') alive.forEach(r => roles[r.id] = { role: r === leader || r.st.TT > 0.8 ? 'kopman' : 'grup' });
  return normalize({ roles, gels: [], work: PLAN ? PLAN.work : 'auto', ...dayKeep() });
}
function defaultPlan() { if (!PLAN) PLAN = aiSuggestion(); return PLAN; }
const ptsTxt = a => a.slice(0, 5).join('-') + (a.length > 5 ? '…' : '');

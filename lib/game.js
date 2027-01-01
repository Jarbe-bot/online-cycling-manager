// Spellogica voor de online versie: alles wordt opnieuw afgespeeld uit de opgeslagen invoer
// (seed, picks, plannen). Zo is de server altijd de enige waarheid en blijven plannen verborgen.
// Elke competitie blijft de spelmotor gebruiken waarmee ze gemaakt werd. Een nieuwe versie van de motor
// (andere parcoursen, andere balans) komt als engines/v2.js enz.; lopende competities veranderen dan niet.
const ENGINES = { v1: () => require('../engines/v1.js'), v2: () => require('../engines/v2.js'), v3: () => require('../engines/v3.js'), v4: () => require('../engines/v4.js'), v5: () => require('../engines/v5.js'), v6: () => require('../engines/v6.js'), v7: () => require('../engines/v7.js'), v8: () => require('../engines/v8.js'), v9: () => require('../engines/v9.js'), v10: () => require('../engines/v10.js'), v11: () => require('../engines/v11.js'), v12: () => require('../engines/v12.js'), v13: () => require('../engines/v13.js'), v14: () => require('../engines/v14.js'), v15: () => require('../engines/v15.js'), v16: () => require('../engines/v16.js'), v17: () => require('../engines/v17.js'), v18: () => require('../engines/v18.js'), v19: () => require('../engines/v19.js'), v20: () => require('../engines/v20.js'), v21: () => require('../engines/v21.js') };
// de renners horen bij de motorversie: v3 gebruikt de CyclingOracle-cijfers
const RIDER_FILES = { v1: () => require('../riders.json'), v2: () => require('../riders.json'), v3: () => require('../riders-v3.json'), v4: () => require('../riders-v3.json'), v5: () => require('../riders-v3.json'), v6: () => require('../riders-v6.json'), v7: () => require('../riders-v6.json'), v8: () => require('../riders-v6.json'), v9: () => require('../riders-v6.json'), v10: () => require('../riders-v10.json'), v11: () => require('../riders-v10.json'), v12: () => require('../riders-v10.json'), v13: () => require('../riders-v10.json'), v14: () => require('../riders-v10.json'), v15: () => require('../riders-v10.json'), v16: () => require('../riders-v10.json'), v17: () => require('../riders-v10.json'), v18: () => require('../riders-v18.json'), v19: () => require('../riders-v18.json'), v20: () => require('../riders-v18.json'), v21: () => require('../riders-v21.json') };
const ridersFor = comp => (RIDER_FILES[(comp && comp.settings && comp.settings.engine) || 'v1'] || RIDER_FILES.v1)();
const CURRENT_ENGINE = 'v21'; // v21: staminaverbruik gewogen met terrein en renner, duurdere aanvallen. v20: renner-plafond boven 1100 (half) + verwachtingsfactor op een gemeten verwachting
// v19: // v19: renner-plafond (boven 900 telt een kwart) in plaats van de verwachtingsfactor
// v18: // v18: nieuwe puntentelling (ritzege overal 100, geel eind 500)
// v17: // v17: niet laten wegrijden, meespringen in de vlucht, de vlucht ontstaat op het terrein van de start
// v16: // v16: knecht in de vlucht; knecht voor een vluchter als die de vlucht mist
// v15: // v15: korte steile cols bevoordelen punch, lange cols uithouding (aanvallen en slotklim)
// v14: // v14: zwaarte van bergritten volgens de cols; in een tijdrit valt niemand nog zomaar buiten tijd
// v13: // v13: verwachtingsfactor alleen voor uitschieters (geen bonus meer)
// v12: // v12: schaduwkopman helpt en neemt over, knechten bij een beschermde kopman, gelletje voor een knecht
// v11: // v11: een gelletje geeft ook meer kans om in de vlucht te geraken
// v10: // v10: eerlijke verwachtingsfactor (gemeten punten per renner), minder pure sprinters in heuvelvluchten
// v9: // v9: vluchten zoals in echte grote rondes; wie de vlucht mist, valt terug op een rol naar keuze
// v8: // v8: sprinters zonder trein zoeken een wiel; vluchtgrootte volgens het terrein
// v7: // v7: zoals v6, maar je krijgt nooit een set terug die je al voor je had
// v6: // v6: draft met sets (iedereen kiest tegelijk, de zwakste ploeg krijgt de sterkste overgebleven set)
// v5: // v5: aanvallen op een gekozen punt van het parcours (klim, afdaling, van ver, slotklim), met kans volgens wat er nog komt, wie wil jagen en het klassement
// v4: zoals v3, maar knechten worden gewogen zonder de rek voor toppers (kopmannen raakten te snel leeg) // v2: kleinere voorsprong als de vlucht voor het klassement achtervolgd wordt, AI spaart lege renners
const engineFor = comp => (ENGINES[(comp && comp.settings && comp.settings.engine) || 'v1'] || ENGINES.v1)();
const E = engineFor(null); // voor wat niet van een competitie afhangt

const TEAMS = 20;
const ZONE = 'Europe/Brussels';

// ---------- tijd ----------
// volgende keer dat het in Brussel HH:MM is, na `from`
function nextLocalTime(from, hhmm) {
  const [H, M] = hhmm.split(':').map(Number);
  const parts = d => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).map(p => [p.type, p.value]));
  const offsetMin = d => { const p = parts(d); const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute); return Math.round((asUtc - d.getTime()) / 60000); };
  const p = parts(from);
  for (let add = 0; add < 3; add++) {
    const guess = Date.UTC(+p.year, +p.month - 1, +p.day + add, H, M);
    const t = guess - offsetMin(new Date(guess)) * 60000;
    if (t > from.getTime() + 60000) return new Date(t);
  }
  return new Date(from.getTime() + 24 * 3600e3);
}
// eerstvolgende van een reeks vaste uren (bv. 12:00, 18:00, 21:00), alleen op de gekozen dagen (1 = maandag … 7 = zondag)
function nextScheduled(from, times, days) {
  const dayOk = d => { const w = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, weekday: 'short' }).format(d); return days.includes({ Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[w]); };
  let best = null;
  for (const hhmm of times) {
    let f = from;
    for (let k = 0; k < 8; k++) { const t = nextLocalTime(f, hhmm); if (dayOk(t)) { if (!best || t < best) best = t; break; } f = new Date(t.getTime()); }
  }
  return best || new Date(from.getTime() + 24 * 3600e3);
}
// deadline voor de volgende rit volgens het speeltempo van de competitie
const MIN_LEAD = 30 * 60000;
function stageDeadline(settings, now) {
  const t = settings.tempo || { mode: 'daily', time: '00:00' };
  // minstens een halfuur om de volgende rit te plannen: een vast uur dat te snel volgt, wordt overgeslagen
  if (t.mode === 'daily') return nextScheduled(new Date(now.getTime() + MIN_LEAD), t.times && t.times.length ? t.times : [t.time || '00:00'], t.days && t.days.length ? t.days : [1, 2, 3, 4, 5, 6, 7]);
  if (t.mode === 'interval') return new Date(now.getTime() + Math.max(1, t.minutes || 60) * 60000);
  return new Date(now.getTime() + Math.max(1, t.maxHours || 48) * 3600e3); // 'ready': rijden zodra iedereen klaar is, uiterlijk na maxHours
}
const pickDeadline = (settings, now) => new Date(now.getTime() + Math.max(1, settings.pickMinutes || 120) * 60000);

// ---------- ploegkleuren ----------
// spelers kiezen hun kleuren; AI-ploegen houden hun vaste kleuren, tenzij die te hard op die van een speler lijken
const SPARE = ['#14b8a6', '#a3e635', '#f43f5e', '#8b5cf6', '#0ea5e9', '#eab308', '#d946ef', '#22c55e', '#fb7185', '#64748b', '#f97316', '#3b82f6', '#84cc16', '#e11d48', '#06b6d4'];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// kleurverschil zoals het oog het ongeveer ziet (gewogen RGB)
function colorDist(a, b) { const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b), rm = (r1 + r2) / 2; return Math.sqrt((2 + rm / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - rm) / 256) * (b1 - b2) ** 2); }
const TOO_CLOSE = 120;
const isHex = c => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);
function assignColors(members, Eng = E) {
  const out = {}, taken = [];
  members.filter(m => m.team_idx != null).forEach(m => { const c1 = isHex(m.color) ? m.color.toLowerCase() : null, c2 = isHex(m.color2) ? m.color2.toLowerCase() : '#ffffff'; if (c1) { out[m.team_idx] = [c1, c2]; taken.push(c1); } });
  // spelers zonder eigen kleur krijgen er een uit de reservelijst
  members.filter(m => m.team_idx != null && !out[m.team_idx]).forEach(m => { const ai = Eng.AI_TEAMS.map(t => t.color); const c = SPARE.find(x => taken.concat(ai).every(t => colorDist(t, x) >= TOO_CLOSE)) || SPARE.find(x => taken.every(t => colorDist(t, x) >= TOO_CLOSE)) || SPARE[0]; out[m.team_idx] = [c, '#ffffff']; taken.push(c); });
  const players = Object.values(out).map(x => x[0]);
  for (let i = 0; i < TEAMS; i++) {
    if (out[i]) continue;
    const base = Eng.AI_TEAMS[i];
    if (players.every(p => colorDist(p, base.color) >= TOO_CLOSE)) { out[i] = [base.color, base.color2]; taken.push(base.color); continue; }
    const c = SPARE.find(x => taken.every(t => colorDist(t, x) >= TOO_CLOSE)) || SPARE.find(x => players.every(p => colorDist(p, x) >= TOO_CLOSE)) || base.color;
    out[i] = [c, base.color2]; taken.push(c);
  }
  return out;
}

// ---------- opnieuw afspelen ----------
function replay(comp, members, picks, plans) {
  const humans = members.filter(m => m.team_idx != null).map(m => m.team_idx);
  const names = Object.fromEntries(members.filter(m => m.team_idx != null).map(m => [m.team_idx, m.team_name]));
  const E = engineFor(comp);
  const config = comp.settings && comp.settings.config ? { ...E.DEFAULT_CONFIG, ...comp.settings.config } : undefined;
  const g = E.newGame(ridersFor(comp), { seed: comp.seed, humans, names, config, colors: assignColors(members, E) });
  Object.defineProperty(g, 'E', { value: E, enumerable: false }); // de motor van deze competitie
  if (comp.settings && Array.isArray(comp.settings.expect)) g.expectVals = comp.settings.expect; // v20: de gemeten verwachting wordt maar één keer berekend
  E.draftRound(g); // AI kiest tot de eerste speler aan de beurt is
  const ps = picks.slice().sort((a, b) => a.seq - b.seq);
  const sets = g.draft && g.draft.mode === 'shuffle';
  for (const p of ps) { if (g.phase !== 'draft') break; const id = p.rider_id == null ? 'auto' : p.rider_id; if (sets) E.draftSubmit(g, p.team_idx, id, Math.floor(p.seq / 100)); else E.draftAdvance(g, id); }
  const byStage = {};
  plans.forEach(p => { (byStage[p.stage_no] ||= {})[p.team_idx] = p.plan; });
  for (let s = 1; s <= (comp.stage_no || 0) && g.phase === 'tour'; s++) E.nextStage(g, byStage[s] || {});
  return g;
}

// ---------- draft: wie moet er nog kiezen (werkt voor elke motorversie) ----------
const isSets = g => !!(g.draft && g.draft.mode === 'shuffle');
function waiting(g) { if (g.phase !== 'draft') return []; if (g.E.draftWaiting) return g.E.draftWaiting(g); const t = g.E.draftTurn(g); return t != null && g.humans.has(t) ? [t] : []; }
// het volgnummer van een pick: met sets ronde*100 + ploeg (iedereen kiest tegelijk), anders gewoon de volgende
const pickSeq = (g, team, picks) => isSets(g) ? g.draft.round * 100 + team : picks.length;
// sleutel voor meldingen: één per ronde en per speler
const turnKey = (g, team, picks) => isSets(g) ? `r${g.draft.round}:${team}` : String(picks.length);

// ---------- wat de server moet doen: picks die verlopen zijn, ritten die gereden moeten worden ----------
// geeft een lijst van wijzigingen terug; de API voert ze uit en speelt opnieuw af tot er niets meer te doen is
// bij vaste uren vertrekt de rit op het vaste uur; alleen met 'early' (vinkje 'Meteen rijden als iedereen klaar is') vroeger
function waitsForHour(comp) { const t = (comp.settings || {}).tempo || {}; return t.mode === 'daily' && !t.early; }
function due(comp, members, picks, plans, now) {
  if (comp.status === 'draft') {
    const g = replay(comp, members, picks, plans);
    if (g.phase !== 'draft') return { kind: 'startTour', expect: g.expectVals || null };
    if (comp.deadline && now >= new Date(comp.deadline)) return { kind: 'autoPick', picks: waiting(g).map(team => ({ seq: pickSeq(g, team, picks), team })) };
    return null;
  }
  if (comp.status === 'tour') {
    const next = (comp.stage_no || 0) + 1;
    const humans = members.filter(m => m.team_idx != null);
    const ready = humans.length && humans.every(m => plans.some(p => p.stage_no === next && p.team_idx === m.team_idx && p.ready));
    if ((ready && !waitsForHour(comp)) || (comp.deadline && now >= new Date(comp.deadline))) return { kind: 'ride', stage: next };
  }
  return null;
}

// ---------- wat de speler te zien krijgt ----------
function snapshot(g, viewerTeam) {
  const drop = new Set(['rng', 'state', 'byId', 'bands', 'spacks']);
  const tour = g.phase !== 'draft';
  const out = JSON.parse(JSON.stringify(g, (k, v) => {
    if (drop.has(k) || typeof v === 'function') return undefined;
    if (v instanceof Set) return [...v];
    return v;
  }));
  delete out.raw; // v20: de volledige rennerslijst (alleen nodig voor de simulaties van de verwachting); team.raw blijft
  delete out.expectVals; (out.teams || []).forEach(t => { if (t.expect) t.expect = true; }); // v20: het verwachte puntenaantal blijft verborgen, alleen de verwachte plaats en de factor zijn zichtbaar
  if (tour) { delete out.riders; if (out.draft) out.draft = { n: out.draft.n, per: out.draft.per, log: out.draft.log }; }
  // klassementen: alleen ids en waarden, de renners zelf zitten al in de ploegen
  if (g.cl) out.cl = Object.fromEntries(Object.entries(g.cl).map(([k, arr]) => [k, Array.isArray(arr) ? arr.slice(0, 30).map(r => ({ id: r.id })) : arr]));
  // doelstellingen en strategie van de AI-ploegen blijven geheim (ook niet zichtbaar via de ontwikkelaarstools)
  (out.teams || []).forEach(t => { if (t.idx !== viewerTeam) { delete t.goals; delete t.goalsStart; delete t.goalsEnd; delete t.strategy; } });
  delete out.strategies;
  (out.stages || []).forEach(s => { delete s.goals; });
  // elk koersverslag vanuit het standpunt van deze speler
  (out.stages || []).forEach(s => { if (s.stories) { s.story = s.stories[viewerTeam] || s.story; delete s.stories; } });
  // wat de client nodig heeft om de assistent en voorspellingen lokaal te berekenen
  const st = g.state || {};
  out.stateLite = { gcLeader: st.gcLeader || null, gcTop: st.gcTop ? [...st.gcTop] : [], gcTop10: st.gcTop10 ? [...st.gcTop10] : [], flatCount: st.flatCount || 0 };
  out.human = viewerTeam;
  out.turn = g.E.draftTurn(g);
  out.waiting = waiting(g);
  // sets: je ziet alleen de set die nu voor jou ligt en wat jij al koos; de keuzes van anderen pas als de ronde voorbij is
  if (!tour && isSets(g) && out.draft) {
    const d = g.draft;
    out.draft = { mode: 'shuffle', n: d.n, per: d.per, round: d.round, pick: d.pick, log: out.draft.log, rosters: out.draft.rosters,
      set: viewerTeam != null && viewerTeam >= 0 ? JSON.parse(JSON.stringify(g.E.setFor(d, viewerTeam))) : [], myChoice: d.chosen[viewerTeam] ?? null };
  }
  return out;
}

module.exports = { waitsForHour, waiting, pickSeq, turnKey, isSets, ridersFor, nextScheduled, engineFor, CURRENT_ENGINE, assignColors, colorDist, isHex, E, TEAMS, replay, due, snapshot, stageDeadline, pickDeadline, nextLocalTime };

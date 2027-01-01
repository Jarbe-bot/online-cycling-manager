// De API zonder framework: handle(action, input, user) → resultaat. api/game.js zet dit om naar Vercel.
const season = require('./season');
const { waiting, pickSeq, turnKey, isSets, ridersFor, E, TEAMS, replay, due, snapshot, stageDeadline, pickDeadline, assignColors, isHex, engineFor, CURRENT_ENGINE } = require('./game');
const col = (c, d) => isHex(c) ? c.toLowerCase() : d;
const { getStore } = require('./store');
const notify = require('./notify');

class ApiError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new ApiError(status, msg); };

const DEFAULT_SETTINGS = { tempo: { mode: 'daily', time: '00:00' }, pickMinutes: 120 };
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
const cleanName = (s, fallback) => (String(s || '').replace(/[<>]/g, '').trim().slice(0, 30)) || fallback;

function cleanSettings(s = {}) {
  const t = s.tempo || {};
  const tempo = t.mode === 'interval' ? { mode: 'interval', minutes: Math.min(10080, Math.max(1, +t.minutes || 60)) }
    : t.mode === 'ready' ? { mode: 'ready', maxHours: Math.min(336, Math.max(1, +t.maxHours || 48)) }
    : (() => { // vaste uren, eventueel alleen op bepaalde dagen
      const ok = x => /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
      const times = [...new Set((Array.isArray(t.times) ? t.times : [t.time]).map(x => String(x || '').trim()).filter(ok))].sort().slice(0, 12);
      const days = [...new Set((Array.isArray(t.days) ? t.days : [1, 2, 3, 4, 5, 6, 7]).map(Number).filter(d => d >= 1 && d <= 7))].sort();
      return { mode: 'daily', times: times.length ? times : ['20:00'], days: days.length ? days : [1, 2, 3, 4, 5, 6, 7], early: !!t.early };
    })();
  return { tempo, pickMinutes: Math.min(10080, Math.max(1, +s.pickMinutes || 120)) };
}

async function load(store, id) {
  const comp = await store.getComp(id);
  if (!comp) fail(404, 'Competitie niet gevonden');
  const [members, picks, plans] = await Promise.all([store.members(id), store.picks(id), store.plans(id)]);
  return { comp, members, picks, plans };
}

// voer alles uit wat intussen moest gebeuren: verlopen picks, ritten waarvan de deadline voorbij is of waarvoor iedereen klaar is
// opts.check: daarna ook kijken wie een melding moet krijgen (beurt in de draft, herinneringen)
async function advance(store, id, now = new Date(), opts = {}) {
  const events = [];
  for (let i = 0; i < 400; i++) {
    const { comp, members, picks, plans } = await load(store, id);
    const d = due(comp, members, picks, plans, now);
    if (!d) {
      if (opts.out) opts.out.data = { comp, members, picks, plans }; // de laatste stand, zodat de aanroeper niet opnieuw hoeft te laden
      if (events.length) await notify.afterAdvance(store, id, events, now);
      if (events.length || opts.check) {
        let turns = [];
        if (comp.status === 'draft') { const g = replay(comp, members, picks, plans); turns = waiting(g).map(team => ({ team, key: turnKey(g, team, picks), sets: isSets(g) })); }
        await notify.check(store, comp, { members, picks, plans, turns }, now);
      }
      return events.length > 0;
    }
    if (d.kind === 'startTour') {
      const settings = d.expect ? { ...comp.settings, expect: d.expect } : comp.settings; // v20: de gemeten verwachting bewaren
      if (await store.updateComp(id, { status: 'tour', stage_no: 0, deadline: stageDeadline(comp.settings, now).toISOString(), ...(d.expect ? { settings } : {}) }, comp.version)) events.push({ kind: 'tourStart' });
    } else if (d.kind === 'autoPick') {
      let added = false;
      for (const p of d.picks) if (await store.addPick({ comp_id: id, seq: p.seq, team_idx: p.team, rider_id: null, auto: true })) added = true;
      if (added || !d.picks.length) await store.updateComp(id, { deadline: pickDeadline(comp.settings, now).toISOString() }, comp.version);
    } else if (d.kind === 'ride') {
      if (await store.updateComp(id, { stage_no: d.stage, deadline: stageDeadline(comp.settings, now).toISOString() }, comp.version)) {
        const after = await load(store, id);
        const g = replay(after.comp, after.members, after.picks, after.plans);
        if (g.phase === 'done') await store.updateComp(id, { status: 'done', deadline: null }, after.comp.version);
        events.push({ kind: 'ride', stage: d.stage, g });
      }
    }
  }
}

async function member(store, id, user) {
  const members = await store.members(id);
  const m = members.find(x => x.user_id === user.id);
  if (!m) fail(403, 'Je doet niet mee aan deze competitie');
  return { m, members };
}

// bewaart de ploegnaam en kleuren van een account (best effort: een fout hier mag niets tegenhouden)
async function rememberTeam(store, user, input) {
  try { const p = {}; if (input.teamName && String(input.teamName).trim()) p.teamName = String(input.teamName).trim().slice(0, 30); ['color', 'color2'].forEach(k => { if (/^#[0-9a-f]{6}$/i.test(input[k] || '')) p[k] = input[k]; }); if (Object.keys(p).length) await store.putKV('prefs:' + user.id, Object.assign((await store.getKV('prefs:' + user.id)) || {}, p)); } catch (e) { /* niet erg */ }
}
const actions = {
  // verbergen uit je eigen lijst (alleen voor jou; de competitie en de historiek blijven bestaan)
  async hide(store, input, user) {
    const comp = await store.getComp(input.id);
    if (!comp) fail(404, 'Competitie niet gevonden');
    const key = 'hidden:' + user.id, cur = new Set((await store.getKV(key)) || []);
    if (input.hidden === false) cur.delete(comp.id); else cur.add(comp.id);
    await store.putKV(key, [...cur]);
    return { ok: true };
  },
  async mine(store, input, user) {
    const comps = await store.compsForUser(user.id);
    const hidden = new Set((await store.getKV('hidden:' + user.id)) || []), ids = new Set(comps.map(c => c.id));
    const out = [];
    for (const c of comps) { const ms = await store.members(c.id); const m = ms.find(x => x.user_id === user.id); out.push({ id: c.id, hidden: hidden.has(c.id), superseded: !!(c.settings && c.settings.next && ids.has(c.settings.next)),  series: !!(c.settings && (c.settings.series || c.settings.prev || c.settings.next)), name: c.name, season: (c.settings && c.settings.series && c.settings.series.season) || 1, code: c.code, status: c.status, stage_no: c.stage_no, deadline: c.deadline, players: ms.length, team_name: m && m.team_name, owner: c.owner === user.id }); }
    return out;
  },
  // ploegnaam en kleuren per account, om nieuwe spellen mee in te vullen
  async prefs(store, input, user) {
    const p = await store.getKV('prefs:' + user.id);
    if (p) return p;
    // nog niets bewaard: neem de ploeg uit je laatste spel
    const comps = await store.compsForUser(user.id);
    for (const c of comps.slice().sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))) { const m = (await store.members(c.id)).find(x => x.user_id === user.id); if (m) return { teamName: m.team_name, color: m.color, color2: m.color2 }; }
    return {};
  },
  async create(store, input, user) {
    const settings = { ...cleanSettings(input.settings), engine: CURRENT_ENGINE }; // de motorversie ligt vast voor deze competitie
    let comp = null;
    for (let i = 0; i < 5 && !comp; i++) comp = await store.insertComp({ code: newCode(), name: cleanName(input.name, 'Grote ronde'), owner: user.id, settings, seed: Math.floor(Math.random() * 1e9) });
    if (!comp) fail(500, 'Kon geen code maken');
    await store.addMember({ comp_id: comp.id, user_id: user.id, team_name: cleanName(input.teamName, 'Ploeg 1'), color: col(input.color, null), color2: col(input.color2, '#ffffff') });
    await rememberTeam(store, user, input);
    return { id: comp.id, code: comp.code };
  },
  async join(store, input, user) {
    const comp = await store.getCompByCode(String(input.code || '').toUpperCase().trim());
    if (!comp) fail(404, 'Geen competitie met die code');
    const members = await store.members(comp.id);
    if (members.some(m => m.user_id === user.id)) return { id: comp.id };
    if (comp.status !== 'lobby') fail(409, 'Deze competitie is al gestart');
    if (members.length >= TEAMS) fail(409, 'De competitie is vol');
    await store.addMember({ comp_id: comp.id, user_id: user.id, team_name: cleanName(input.teamName, 'Ploeg ' + (members.length + 1)), color: col(input.color, null), color2: col(input.color2, '#ffffff') });
    await rememberTeam(store, user, input);
    return { id: comp.id };
  },
  // eigen ploegnaam en kleuren aanpassen (kan altijd; de nieuwe naam en kleuren gelden overal meteen)
  async team(store, input, user) {
    const { m } = await member(store, input.id, user);
    await store.updateMember(input.id, user.id, { team_name: cleanName(input.teamName, m.team_name), color: col(input.color, m.color || null), color2: col(input.color2, m.color2 || '#ffffff') });
    await rememberTeam(store, user, input);
    return { ok: true };
  },
  // nieuw parcours (en een nieuwe rennerspool) zolang de draft niet gestart is
  async reroll(store, input, user) {
    const comp = await store.getComp(input.id);
    if (!comp || comp.owner !== user.id) fail(403, 'Alleen de maker kan het parcours veranderen');
    if (comp.status !== 'lobby') fail(409, 'De competitie is al gestart');
    await store.updateComp(comp.id, { seed: Math.floor(Math.random() * 1e9) }, comp.version);
    return { ok: true };
  },
  // export voor analyse (alleen de maker): alles om het spel exact na te rijden, zonder account-id's
  // plannen van ritten die nog niet gereden zijn blijven eruit, zodat de maker niet in andermans koersplan kan kijken
  async exportComp(store, input, user) {
    const { comp, members, picks, plans } = await load(store, input.id);
    if (comp.owner !== user.id) fail(403, 'Alleen de maker kan de spelgegevens exporteren');
    const ridden = comp.status === 'done' ? Infinity : comp.stage_no;
    return {
      format: 'wielermanager-export', formatVersion: 1, exportedAt: new Date().toISOString(),
      comp: { name: comp.name, status: comp.status, seed: comp.seed, stage_no: comp.stage_no, settings: comp.settings, created_at: comp.created_at, engine: (comp.settings || {}).engine || null },
      members: members.map(m => ({ team_idx: m.team_idx, team_name: m.team_name, color: m.color, color2: m.color2, owner: m.user_id === comp.owner })),
      picks: picks.map(x => ({ seq: x.seq, team_idx: x.team_idx, rider_id: x.rider_id, auto: x.auto })),
      plans: plans.filter(x => x.stage_no <= ridden).map(x => ({ stage_no: x.stage_no, team_idx: x.team_idx, plan: x.plan, ready: x.ready })),
    };
  },
  // competitie stopzetten en verwijderen (alleen de maker)
  async remove(store, input, user) {
    const comp = await store.getComp(input.id);
    if (!comp || comp.owner !== user.id) fail(403, 'Alleen de maker kan de competitie verwijderen');
    const S = comp.settings || {};
    if (comp.status === 'done' && (S.series || S.prev || S.next)) fail(409, 'Dit seizoen hoort bij de historiek van jullie reeks en blijft bewaard. Je kunt het wel verbergen uit je lijst.');
    await store.deleteComp(comp.id);
    return { ok: true };
  },
  async settings(store, input, user) {
    const comp = await store.getComp(input.id);
    if (!comp || comp.owner !== user.id) fail(403, 'Alleen de maker kan dit aanpassen');
    if (comp.status === 'done') fail(409, 'De competitie is afgelopen');
    // tijdens het spel mag de maker het speeltempo nog wijzigen; het geldt vanaf de volgende deadline (de huidige blijft staan)
    const clean = cleanSettings(input.settings), keep = comp.status !== 'lobby' && input.settings.pickMinutes == null ? { pickMinutes: comp.settings.pickMinutes } : {};
    const S = comp.settings || {}, link = Object.fromEntries(['series', 'prev', 'next', 'expect'].filter(k => S[k] != null).map(k => [k, S[k]])); // de koppeling met andere seizoenen blijft
    await store.updateComp(comp.id, { settings: { ...clean, ...keep, ...link, engine: S.engine }, name: comp.status === 'lobby' ? cleanName(input.name, comp.name) : comp.name }, comp.version);
    return { ok: true };
  },
  // na de ronde: een nieuw seizoen met dezelfde spelers, ploegnamen, kleuren en instellingen (met de nieuwste motor)
  async nextSeason(store, input, user) {
    const comp = await store.getComp(input.id);
    if (!comp) fail(404, 'Competitie niet gevonden');
    if (comp.owner !== user.id) fail(403, 'Alleen de maker kan een nieuw seizoen starten');
    if (comp.status !== 'done') fail(409, 'De ronde is nog niet afgelopen');
    if (comp.settings && comp.settings.next) return { id: comp.settings.next };
    const ser = season.seriesOf(comp), S = comp.settings || {};
    const settings = { tempo: S.tempo, pickMinutes: S.pickMinutes, engine: CURRENT_ENGINE, series: { id: ser.id, season: ser.season + 1 }, prev: comp.id };
    let next = null;
    for (let i = 0; i < 5 && !next; i++) next = await store.insertComp({ code: newCode(), name: comp.name, owner: comp.owner, settings, seed: Math.floor(Math.random() * 1e9) });
    if (!next) fail(500, 'Kon geen code maken');
    // eerst de koppeling op het oude seizoen, zodat er nooit twee volgende seizoenen ontstaan
    if (!(await store.updateComp(comp.id, { settings: { ...S, series: ser, next: next.id } }, comp.version))) { await store.deleteComp(next.id); const now2 = await store.getComp(comp.id); if (now2 && now2.settings && now2.settings.next) return { id: now2.settings.next }; fail(409, 'Probeer opnieuw'); }
    for (const m of await store.members(comp.id)) await store.addMember({ comp_id: next.id, user_id: m.user_id, team_name: m.team_name, color: m.color || null, color2: m.color2 || '#ffffff' });
    return { id: next.id, code: next.code };
  },
  async history(store, input, user) {
    const comp = await store.getComp(input.id);
    if (!comp) fail(404, 'Competitie niet gevonden');
    if (!(await store.members(comp.id)).some(m => m.user_id === user.id)) fail(403, 'Je doet niet mee aan deze competitie');
    const h = season.history(store, comp), me = x => { const o = { ...x, me: x.user === user.id }; delete o.user; return o; }; // geen account-id's naar de browser
    const r = await h;
    return { ...r, ranking: r.ranking.map(me), seasons: r.seasons.map(x => x.players ? { ...x, players: x.players.map(me), stages: x.stages.map(st => ({ ...st, winner: st.winner && { ...st.winner, user: undefined } })) } : x) };
  },
  async start(store, input, user, now) {
    const comp = await store.getComp(input.id);
    if (!comp || comp.owner !== user.id) fail(403, 'Alleen de maker kan starten');
    if (comp.status !== 'lobby') fail(409, 'De competitie is al gestart');
    const members = await store.members(comp.id);
    // spelers krijgen een willekeurige plaats tussen de 20 ploegen; de rest is AI
    const seats = Array.from({ length: TEAMS }, (_, i) => i).sort(() => Math.random() - 0.5);
    for (let i = 0; i < members.length; i++) await store.updateMember(comp.id, members[i].user_id, { team_idx: seats[i] });
    if (!(await store.updateComp(comp.id, { status: 'draft', deadline: pickDeadline(comp.settings, now).toISOString() }, comp.version))) fail(409, 'Probeer opnieuw');
    await advance(store, comp.id, now, { check: true });
    return { ok: true };
  },
  async state(store, input, user, now, opts = {}) {
    const out = {};
    await advance(store, input.id, now, { check: !!opts.check, out });
    const { comp, members, picks, plans } = out.data;
    const me = members.find(x => x.user_id === user.id);
    if (!me) fail(403, 'Je doet niet mee aan deze competitie');
    const next = comp.stage_no + 1;
    const base = {
      comp: { id: comp.id, name: comp.name, code: comp.code, status: comp.status, stage_no: comp.stage_no, deadline: comp.deadline, settings: comp.settings, owner: comp.owner === user.id },
      players: members.map(m => ({ name: m.team_name, team: m.team_idx, me: m.user_id === user.id, color: m.color || null, color2: m.color2 || '#ffffff', ready: comp.status === 'tour' && plans.some(p => p.stage_no === next && p.team_idx === m.team_idx && p.ready), hasPlan: comp.status === 'tour' && plans.some(p => p.stage_no === next && p.team_idx === m.team_idx) })),
      myTeam: me.team_idx
    };
    if (comp.status === 'lobby') {
      const g = engineFor(comp).newGame(ridersFor(comp), { seed: comp.seed });
      return { ...base, course: g.course };
    }
    const g = replay(comp, members, picks, plans);
    const mine = plans.filter(p => p.team_idx === me.team_idx).sort((a, b) => b.stage_no - a.stage_no);
    return { ...base, game: snapshot(g, me.team_idx), myPlan: (mine.find(p => p.stage_no === next) || {}).plan || null, myReady: !!(mine.find(p => p.stage_no === next) || {}).ready, prevPlan: (mine.find(p => p.stage_no <= comp.stage_no) || {}).plan || null };
  },
  async pick(store, input, user, now) {
    // één keer laden (en eerst afhandelen wat al verlopen is), dan alles in het geheugen: elke databankoproep kost online tijd
    const out = {};
    await advance(store, input.id, now, { out }); // eerst afhandelen wat al verlopen is
    const { comp, members, picks } = out.data, plans = [];
    const m = members.find(x => x.user_id === user.id);
    if (!m) fail(403, 'Je doet niet mee aan deze competitie');
    if (comp.status !== 'draft') fail(409, 'De draft is voorbij');
    const g = replay(comp, members, picks, plans);
    if (!waiting(g).includes(m.team_idx)) fail(409, isSets(g) ? 'Je koos al in deze ronde' : 'Je bent niet aan de beurt');
    const opts = g.E.draftOptions ? g.E.draftOptions(g, m.team_idx) : g.draft.band;
    if (!opts.some(r => r.id === +input.riderId)) fail(400, 'Die renner is niet meer beschikbaar');
    const round = isSets(g) ? g.draft.round : null;
    if (!(await store.addPick({ comp_id: comp.id, seq: pickSeq(g, m.team_idx, picks), team_idx: m.team_idx, rider_id: +input.riderId, auto: false }))) fail(409, 'Iemand was je voor, probeer opnieuw');
    // nieuwe deadline: na elke pick, of met sets pas als de ronde voorbij is (zonder opnieuw te laden: de keuze gewoon hier toepassen)
    if (isSets(g)) g.E.draftSubmit(g, m.team_idx, +input.riderId, round);
    if (!isSets(g) || g.phase !== 'draft' || g.draft.round !== round) await store.updateComp(comp.id, { deadline: pickDeadline(comp.settings, now).toISOString() }, comp.version);
    // meteen de nieuwe stand terugsturen: de app hoeft niet opnieuw te vragen
    return { ok: true, state: await actions.state(store, input, user, now, { check: true }) };
  },
  async plan(store, input, user, now) {
    await advance(store, input.id, now); // een rit waarvan de deadline voorbij is, wordt eerst gereden: te laat is te laat
    const { m } = await member(store, input.id, user);
    const comp = await store.getComp(input.id);
    if (comp.status !== 'tour') fail(409, 'Er wordt nu niet gekoerst');
    if (+input.stageNo !== comp.stage_no + 1) fail(409, 'Deze rit is al gereden');
    const plan = input.plan;
    if (!plan || typeof plan !== 'object' || !plan.roles || typeof plan.roles !== 'object' || JSON.stringify(plan).length > 60000) fail(400, 'Ongeldig plan'); // zonder rollen zou de rit vastlopen
    await store.upsertPlan({ comp_id: comp.id, stage_no: comp.stage_no + 1, team_idx: m.team_idx, plan, ready: !!input.ready });
    await advance(store, comp.id, now, { check: !!input.ready });
    return { ok: true };
  },
  async tick(store, input, user, now) {
    for (const c of await store.activeComps()) { try { await advance(store, c.id, now, { check: true }); } catch (e) { console.error('tick', c.id, e.message); } }
    return { ok: true };
  },
  // pushmeldingen: dit toestel aan- of afmelden
  async pushSub(store, input, user) {
    const s = input.sub || {};
    if (!/^https:\/\//.test(s.endpoint || '') || !s.keys || !s.keys.p256dh || !s.keys.auth || JSON.stringify(s).length > 2000) fail(400, 'Ongeldig toestel');
    await store.saveSub(user.id, { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } });
    return { ok: true };
  },
  async pushUnsub(store, input, user) {
    if (input.endpoint) await store.deleteSub(String(input.endpoint), user.id);
    return { ok: true };
  },
  // een testmelding naar je eigen toestellen
  async pushTest(store, input, user) {
    const n = await notify.push(store, [user.id], { title: 'Meldingen staan aan', body: 'Zo krijg je te horen wanneer jij aan de beurt bent en wanneer een rit gereden is.', url: '/', tag: 'wm-test' });
    return { sent: n };
  }
};

async function handle(action, input, user, now = new Date()) {
  const store = getStore();
  const fn = actions[action];
  if (!fn) fail(404, 'Onbekende actie');
  if (!user && action !== 'tick') fail(401, 'Log eerst in');
  return fn(store, input || {}, user, now);
}

module.exports = { handle, advance, ApiError, cleanSettings, DEFAULT_SETTINGS };

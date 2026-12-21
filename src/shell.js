// ---------- online laag: inloggen, competities, lobby, synchroniseren met de server ----------
const ONLINE = { sb: null, token: null, user: null, testUser: null, comp: null, state: null, poll: null, lastKey: '', compId: null };
const DAYS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const TEMPO_TXT = t => !t ? '' : t.mode === 'daily' ? `om ${(t.times || [t.time]).join(', ')}${t.days && t.days.length < 7 ? ' op ' + t.days.map(d => DAYS[d - 1]).join(', ') : ', elke dag'}` : t.mode === 'interval' ? `elke ${t.minutes >= 60 && t.minutes % 60 === 0 ? (t.minutes / 60) + ' uur' : t.minutes + ' minuten'}` : `zodra iedereen klaar is (uiterlijk na ${t.maxHours} uur)`;
// speeltempo kiezen: vaste uren (meerdere per dag, gekozen dagen), om de zoveel tijd, of zodra iedereen klaar is
function tempoFields(t = { mode: 'daily', times: ['20:00'] }) {
  const times = (t.times || (t.time ? [t.time] : ['20:00'])).join(', '), days = t.days || [1, 2, 3, 4, 5, 6, 7];
  return `<div class="row my6"><label class="mut">Ritten <select id="tm"><option value="daily"${t.mode === 'daily' ? ' selected' : ''}>op vaste uren</option><option value="interval"${t.mode === 'interval' ? ' selected' : ''}>om de zoveel tijd</option><option value="ready"${t.mode === 'ready' ? ' selected' : ''}>zodra iedereen klaar is</option></select></label></div>
    <div id="tmDaily"><div class="row my6"><input id="tmTimes" value="${times}" placeholder="12:00, 18:00, 21:00" class="grow"></div><div class="mut">Eén of meer uren, gescheiden door komma's. Bijvoorbeeld 12:00, 18:00, 21:00 voor drie ritten per dag.</div>
      <div class="row my6">${DAYS.map((d, i) => `<label class="chip"><input type="checkbox" data-day="${i + 1}"${days.includes(i + 1) ? ' checked' : ''}> ${d}</label>`).join('')}</div></div>
    <div id="tmInt" class="row my6 hide"><input id="tmMin" type="number" min="1" value="${t.minutes || 60}"> <span class="mut">minuten tussen twee ritten</span></div>
    <div id="tmReady" class="row my6 hide"><span class="mut">uiterlijk na</span> <input id="tmMax" type="number" min="1" value="${t.maxHours || 48}"> <span class="mut">uur</span></div>
    <div class="mut">Zijn alle spelers klaar, dan wordt de rit altijd meteen gereden.</div>`;
}
function bindTempo() { const sync = () => { const v = $('tm').value; $('tmDaily').classList.toggle('hide', v !== 'daily'); $('tmInt').classList.toggle('hide', v !== 'interval'); $('tmReady').classList.toggle('hide', v !== 'ready'); }; $('tm').onchange = sync; sync(); }
function readTempo() {
  const v = $('tm').value;
  if (v === 'interval') return { mode: 'interval', minutes: +$('tmMin').value };
  if (v === 'ready') return { mode: 'ready', maxHours: +$('tmMax').value };
  const times = $('tmTimes').value.split(/[,; ]+/).map(x => x.trim().replace('.', ':').replace(/^(\d):/, '0$1:')).filter(Boolean);
  return { mode: 'daily', times, days: [...document.querySelectorAll('[data-day]')].filter(c => c.checked).map(c => +c.dataset.day) };
}
const STATUS_TXT = { lobby: 'Wacht op start', draft: 'Draft bezig', tour: 'Ronde bezig', done: 'Afgelopen' };
// ploegkleuren tonen
const kit = (c1, c2, big) => `<span class="kit${big ? ' big' : ''}" style="--c1:${c1 || '#64748b'};--c2:${c2 || '#ffffff'}"></span>`;
function teamTag(ti) { const t = G && G.teams && G.teams[ti]; return t ? kit(t.color, t.color2) + esc(t.name) : ''; }
function colorDistC(a, b) { const f = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const [r1, g1, b1] = f(a), [r2, g2, b2] = f(b), rm = (r1 + r2) / 2; return Math.sqrt((2 + rm / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - rm) / 256) * (b1 - b2) ** 2); }
const colorInputs = (pre, c1, c2) => `<span class="colors"><span class="mut">Kleuren</span><input type="color" id="${pre}c1" value="${c1 || '#ffd400'}" title="truikleur"><input type="color" id="${pre}c2" value="${c2 || '#111111'}" title="tweede kleur"></span>`;
function toast(msg) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 2200); }
function showErr(msg) { const e = document.getElementById('errbox'); if (e) { e.textContent = msg; e.classList.remove('hide'); } else alert(msg); }

async function api(action, input = {}, method = 'POST') {
  const headers = { 'Content-Type': 'application/json' };
  if (ONLINE.sb) { const { data } = await ONLINE.sb.auth.getSession(); if (data.session) headers.Authorization = 'Bearer ' + data.session.access_token; }
  else if (ONLINE.testUser) headers['x-test-user'] = ONLINE.testUser;
  const url = '/api/game?a=' + action + (method === 'GET' ? '&' + new URLSearchParams(input) : '');
  const r = await fetch(url, { method, headers, body: method === 'GET' ? undefined : JSON.stringify(input) });
  const j = await r.json().catch(() => ({ error: 'Geen antwoord van de server' }));
  if (!r.ok) throw new Error(j.error || 'Fout ' + r.status);
  return j;
}

async function boot() {
  const cfg = await fetch('/api/config').then(r => r.json()).catch(() => ({}));
  if (cfg.url && cfg.anonKey && window.supabase) {
    ONLINE.sb = window.supabase.createClient(cfg.url, cfg.anonKey);
    const { data } = await ONLINE.sb.auth.getSession();
    ONLINE.user = data.session ? data.session.user : null;
    ONLINE.sb.auth.onAuthStateChange((_e, session) => { const had = !!ONLINE.user; ONLINE.user = session ? session.user : null; if (had !== !!ONLINE.user) route(); });
  } else {
    // lokaal testen zonder Supabase: kies een testnaam
    ONLINE.testUser = localStorage.getItem('wm-test-user');
    ONLINE.user = ONLINE.testUser ? { email: ONLINE.testUser + ' (test)' } : null;
  }
  window.addEventListener('hashchange', route);
  route();
}

function headerWho() {
  const w = document.getElementById('who');
  if (!w) return;
  w.innerHTML = ONLINE.user ? `<span>${esc(ONLINE.user.email || '')}</span><button class="sec" id="btnOut" style="padding:4px 10px;font-size:13px">Uitloggen</button>` : '';
  const b = document.getElementById('btnOut');
  if (b) b.onclick = async () => { if (ONLINE.sb) await ONLINE.sb.auth.signOut(); else { localStorage.removeItem('wm-test-user'); ONLINE.testUser = null; } ONLINE.user = null; location.hash = '#/'; route(); };
}

function stopPoll() { if (ONLINE.poll) clearInterval(ONLINE.poll); ONLINE.poll = null; }

async function route() {
  stopPoll(); headerWho();
  const h = location.hash.replace(/^#\/?/, '').split('/');
  if (!ONLINE.user) return renderLogin(h[0] === 'join' ? h[1] : null);
  if (h[0] === 'join' && h[1]) return renderHome(h[1].toUpperCase());
  if (h[0] === 'c' && h[1]) return openComp(h[1]);
  renderHome();
}

// ---------- inloggen ----------
function renderLogin(joinCode) {
  if (joinCode) sessionStorage.setItem('wm-join', joinCode);
  const local = !ONLINE.sb;
  $('app').innerHTML = `<div class="hero"><h1>Wielermanager</h1><div class="mt6">Draft je ploeg, stippel elke rit je tactiek uit en neem het op tegen je vrienden in een grote ronde van 21 etappes.</div></div>
  <div class="card narrow"><h2>${local ? 'Testmodus' : 'Inloggen'}</h2>
  ${local ? '<div class="mut mb8">Er is geen Supabase ingesteld, dus je speelt lokaal met een testnaam.</div><div class="row"><input id="tname" placeholder="Jouw naam" class="grow"><button id="go"><span>Verder</span></button></div>'
    : `<div class="mut mb8">Log in met het e-mailadres en wachtwoord dat je kreeg.</div>
       <div class="row mb8"><input id="mail" type="email" placeholder="naam@voorbeeld.be" class="grow" autocomplete="email"></div>
       <div class="row"><input id="pass" type="password" placeholder="Wachtwoord" class="grow" autocomplete="current-password"><button id="go"><span>Inloggen</span></button></div>
       <details class="mt12"><summary>Geen wachtwoord? Stuur me een inloglink</summary><div class="mut my6">Je krijgt een link per mail. Supabase verstuurt er gratis maar een paar per uur.</div><button class="sec" id="goLink"><span>Stuur link</span></button><div id="sent" class="mut hide mt8 c-grn">Check je mailbox en klik op de link.</div></details>`}
  <div id="errbox" class="err hide mt8"></div></div>`;
  const after = () => { const jc = sessionStorage.getItem('wm-join'); location.hash = jc ? '#/join/' + jc : '#/'; route(); };
  if (local) { $('go').onclick = () => { const n = $('tname').value.trim(); if (!n) return; localStorage.setItem('wm-test-user', n); ONLINE.testUser = n; ONLINE.user = { email: n + ' (test)' }; after(); }; return; }
  const login = async () => {
    const email = $('mail').value.trim(), password = $('pass').value;
    if (!email || !password) return showErr('Vul je e-mailadres en wachtwoord in.');
    const { data, error } = await ONLINE.sb.auth.signInWithPassword({ email, password });
    if (error) return showErr(error.message === 'Invalid login credentials' ? 'E-mailadres of wachtwoord klopt niet.' : error.message);
    ONLINE.user = data.user; headerWho(); after();
  };
  $('go').onclick = login;
  $('pass').onkeydown = e => { if (e.key === 'Enter') login(); };
  $('goLink').onclick = async () => {
    const email = $('mail').value.trim(); if (!email) return showErr('Vul eerst je e-mailadres in.');
    const jc = sessionStorage.getItem('wm-join');
    const { error } = await ONLINE.sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname + (jc ? '#/join/' + jc : ''), shouldCreateUser: false } });
    if (error) return showErr(error.message);
    $('sent').classList.remove('hide');
  };
}

// ---------- mijn competities, aanmaken, meedoen ----------
async function renderHome(joinCode) {
  joinCode = joinCode || sessionStorage.getItem('wm-join') || '';
  sessionStorage.removeItem('wm-join');
  $('app').innerHTML = '<div class="card">Laden…</div>';
  let mine = [];
  try { mine = await api('mine', {}, 'GET'); } catch (e) { $('app').innerHTML = `<div class="err">${esc(e.message)}</div>`; return; }
  const tempoForm = tempoFields() + `<div class="row" style="margin:6px 0"><label class="mut">Tijd per pick in de draft <input id="pm" type="number" min="1" value="120"> min</label></div>`;
  $('app').innerHTML = `<div id="errbox" class="err hide"></div>
  <div class="grid">
    <div class="card"><h2>Mijn competities</h2>${mine.length ? mine.map(c => `<a class="list-comp" href="#/c/${c.id}"><div><b style="font-family:var(--cond);font-size:18px">${esc(c.name)}</b><div class="mut">${esc(c.team_name || '')} · ${c.players} speler${c.players === 1 ? '' : 's'} · ${STATUS_TXT[c.status]}${c.status === 'tour' ? ' · ' + c.stage_no + ' ritten gereden' : ''}</div></div><span class="row"><span class="pill">${c.code}</span>${c.owner ? `<button class="sec" data-del="${c.id}" data-name="${esc(c.name)}" style="padding:3px 8px;font-size:12px" title="Competitie stopzetten en verwijderen"><span>✕</span></button>` : ''}</span></a>`).join('') : '<div class="mut">Nog geen competities. Maak er een of doe mee met een code.</div>'}</div>
    <div>
      <div class="card"><h2>Meedoen</h2><div class="row"><input id="jcode" placeholder="CODE" maxlength="6" value="${esc(joinCode)}" style="width:110px;text-transform:uppercase;font-family:var(--cond);font-size:18px;letter-spacing:2px"><input id="jteam" placeholder="Naam van je ploeg" style="flex:1"></div><div class="row" style="margin-top:8px">${colorInputs('j', '#2f7bff', '#ffffff')}<button id="btnJoin"><span>Meedoen</span></button></div></div>
      <div class="card"><h2>Nieuwe competitie</h2><div class="row"><input id="cname" placeholder="Naam (bv. Tour van de vrienden)" style="flex:1"></div><div class="row" style="margin-top:6px"><input id="cteam" placeholder="Naam van je ploeg" style="flex:1">${colorInputs('c', '#ffd400', '#111111')}</div>${tempoForm}<button id="btnCreate"><span>Aanmaken</span></button></div>
    </div>
  </div>`;
  bindTempo();
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = async e => { e.preventDefault(); e.stopPropagation(); if (!confirm('Competitie "' + b.dataset.name + '" stopzetten en verwijderen? Alles gaat verloren, ook voor de andere spelers.')) return; try { await api('remove', { id: b.dataset.del }); toast('Competitie verwijderd'); renderHome(); } catch (err) { alert(err.message); } });
  $('btnJoin').onclick = async () => { try { const r = await api('join', { code: $('jcode').value, teamName: $('jteam').value, color: $('jc1').value, color2: $('jc2').value }); location.hash = '#/c/' + r.id; } catch (e) { showErr(e.message); } };
  $('btnCreate').onclick = async () => {
    const tempo = readTempo();
    try { const r = await api('create', { name: $('cname').value, teamName: $('cteam').value, color: $('cc1').value, color2: $('cc2').value, settings: { tempo, pickMinutes: +$('pm').value } }); location.hash = '#/c/' + r.id; } catch (e) { showErr(e.message); }
  };
}

// ---------- een competitie openen ----------
function hydrate(s) {
  const g = s.game;
  g.byId = {};
  (g.teams || []).forEach(t => t.riders.forEach(r => { g.byId[r.id] = r; if (Array.isArray(r.react)) r.react = new Set(r.react); }));
  g.human = s.myTeam;
  const players = new Set(s.players.map(p => p.team));
  (g.teams || []).forEach(t => { t.player = players.has(t.idx); t.human = t.idx === s.myTeam; });
  const L = g.stateLite || {};
  g.state = { cfg: g.cfg, rng: makeRng(1234567), teams: g.teams || [], byId: g.byId, gcLeader: L.gcLeader, gcTop: new Set(L.gcTop || []), gcTop10: new Set(L.gcTop10 || []), flatCount: L.flatCount || 0 };
  return g;
}
// wat moet veranderen voor het scherm opnieuw getekend wordt; in de lobby ook de spelers, hun kleuren en het parcours
const stateKey = s => [s.comp.status, s.comp.stage_no, s.game && s.game.draft && s.game.draft.log ? s.game.draft.log.length : 0,
  s.comp.status === 'lobby' ? JSON.stringify([s.players.map(p => [p.name, p.color, p.color2]), (s.course || []).map(c => c.type + c.km), s.comp.settings, s.comp.name]) : ''].join('|');

async function openComp(id, keepTab) {
  ONLINE.compId = id;
  if (!ONLINE.state || ONLINE.state.comp.id !== id) $('app').innerHTML = '<div class="card">Laden…</div>';
  let s;
  try { s = await api('state', { id }, 'GET'); } catch (e) { $('app').innerHTML = `<div class="err">${esc(e.message)}</div><a href="#/">Terug</a>`; return; }
  const changed = !ONLINE.state || stateKey(ONLINE.state) !== stateKey(s);
  const prevStage = ONLINE.state && ONLINE.state.comp.id === id ? ONLINE.state.comp.stage_no : null;
  ONLINE.state = s;
  ONLINE.lastKey = stateKey(s);
  if (s.comp.status === 'lobby') { renderLobby(s); }
  else {
    G = hydrate(s);
    if (changed) {
      SUGG = null; OPEN_REACT = null;
      PLAN = s.myPlan ? normalize(JSON.parse(JSON.stringify(s.myPlan))) : null;
      PREV = s.prevPlan || null;
      const real = G.stages ? G.stages.filter(x => !x.rest) : [];
      LASTLOG = real.length ? real[real.length - 1] : null;
      if (prevStage != null && s.comp.stage_no > prevStage) TAB = 'res';
      if (s.comp.status === 'draft') draftNotice(s);
      else if (!keepTab) TAB = LASTLOG && s.comp.status === 'tour' && !s.myPlan ? 'res' : 'plan';
    }
    render();
  }
  startPoll();
}

// melding in de draft: wie is er nu aan het kiezen? Bij je eigen beurt verandert ook de titel van het tabblad
function draftNotice(s) {
  const turn = s.game.turn, p = s.players.find(x => x.team === turn);
  const changed = ONLINE.lastTurn !== undefined && ONLINE.lastTurn !== turn;
  ONLINE.lastTurn = turn;
  document.title = turn === s.myTeam ? '▶ Jouw beurt · Wielermanager' : 'Wielermanager';
  if (!changed) return;
  if (turn === s.myTeam) toast('Jij bent aan de beurt!');
  else if (p) toast(p.name + ' is nu aan het kiezen');
}
// hoe vaak kijken of er iets veranderd is: snel als je zit te wachten (klaar, of je beurt in de draft komt eraan), trager als je zelf nog plant
function pollEvery(s) {
  if (s.comp.status === 'lobby') return 5000;
  if (s.comp.status === 'draft') return 4000;
  return s.myReady ? 3000 : 15000;
}
function startPoll() {
  stopPoll();
  const s = ONLINE.state; if (!s || s.comp.status === 'done') return;
  // af en toe kijken of er iets veranderd is (andere spelers, verlopen deadline); de klok tikt elke seconde
  ONLINE.poll = setInterval(tickClock, 1000);
  let n = 0;
  ONLINE.pollSlow = setInterval(async () => {
    if (++n > 2000 || document.hidden) return;
    if (!ONLINE.state || location.hash.indexOf(ONLINE.compId) < 0) { clearInterval(ONLINE.pollSlow); return; }
    try {
      const s2 = await api('state', { id: ONLINE.compId }, 'GET');
      // niet opnieuw tekenen terwijl iemand in een invulveld typt (bv. zijn ploegnaam in de lobby)
      const typing = document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && s2.comp.status === 'lobby';
      if (stateKey(s2) !== ONLINE.lastKey && !typing) { clearInterval(ONLINE.pollSlow); openComp(ONLINE.compId, true); }
      else { ONLINE.state.players = s2.players; ONLINE.state.comp.deadline = s2.comp.deadline; updateStatusBits(); }
    } catch (e) { /* stil opnieuw proberen */ }
  }, pollEvery(s));
  // vlak na de deadline meteen kijken, zodat iedereen de rit tegelijk ziet
  if (ONLINE.deadlineTimer) clearTimeout(ONLINE.deadlineTimer);
  const left = s.comp.deadline ? new Date(s.comp.deadline) - Date.now() : null;
  if (left != null && left > 0 && left < 2 ** 31 - 1) ONLINE.deadlineTimer = setTimeout(() => { if (ONLINE.compId === s.comp.id) openComp(s.comp.id, true); }, left + 2500);
}
const _stopPoll = stopPoll;
stopPoll = function () { _stopPoll(); if (ONLINE.pollSlow) clearInterval(ONLINE.pollSlow); ONLINE.pollSlow = null; };

function fmtLeft(ms) {
  if (ms <= 0) return 'nu';
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return d ? `${d}d ${h}u` : h ? `${h}u ${String(m).padStart(2, '0')}m` : `${m}:${String(x).padStart(2, '0')}`;
}
function tickClock() {
  const s = ONLINE.state; if (!s || !s.comp.deadline) return;
  document.querySelectorAll('.cd').forEach(el => el.textContent = fmtLeft(new Date(s.comp.deadline) - Date.now()));
}
function playersChips() {
  const s = ONLINE.state; if (!s) return '';
  return s.players.slice().sort((a, b) => (b.ready - a.ready) || a.name.localeCompare(b.name)).map(p => `<span class="chip ${p.ready ? 'ready' : p.hasPlan ? 'plan' : ''}" title="${p.ready ? 'klaar' : p.hasPlan ? 'plan opgeslagen' : 'nog geen plan'}">${p.ready ? '✓ ' : p.hasPlan ? '✎ ' : ''}${p.team != null && G ? teamTag(p.team) : esc(p.name)}${p.me ? ' (jij)' : ''}</span>`).join('');
}
function updateStatusBits() { const el = document.getElementById('chips'); if (el) el.innerHTML = playersChips(); tickClock(); }

// statusbalk boven de tabs tijdens de ronde
function statusBarHtml(up) {
  const s = ONLINE.state, t = s.comp.settings.tempo;
  const deadline = s.comp.deadline ? new Date(s.comp.deadline) : null;
  return `<div class="statusbar"><div style="flex:1;min-width:200px"><div class="stage">Etappe ${up.no} · ${SUB_NAME[up.stage.type]}</div><div class="mut">${esc(s.comp.name)} · ritten ${TEMPO_TXT(t)}${deadline ? ' · deadline ' + deadline.toLocaleString('nl-BE', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</div><div id="chips" class="chips" style="margin-top:6px">${playersChips()}</div></div>
    <div class="row">${deadline ? `<span class="mut">Start over</span><span class="cd">${fmtLeft(deadline - Date.now())}</span>` : ''}<button class="sec" id="btnSave"><span>Opslaan</span></button><button class="${s.myReady ? 'ok' : ''}" id="btnReady"><span>${s.myReady ? '✓ Klaar' : 'Plan indienen'}</span></button></div></div>`;
}
async function submitPlan(ready) {
  const up = upcomingStage(G);
  try {
    const plan = JSON.parse(JSON.stringify(PLAN, (k, v) => v instanceof Set ? [...v] : v));
    await api('plan', { id: ONLINE.compId, stageNo: up.no, plan, ready });
    ONLINE.state.myReady = ready; ONLINE.state.myPlan = plan;
    toast(ready ? 'Plan ingediend' : 'Plan opgeslagen');
    openComp(ONLINE.compId, true);
  } catch (e) { alert(e.message); }
}

// ---------- lobby ----------
function renderLobby(s) {
  const link = location.origin + location.pathname + '#/join/' + s.comp.code;
  const t = s.comp.settings.tempo || {};
  let h = `<div class="hero"><div class="mut">Competitie</div><h1>${esc(s.comp.name)}</h1><div class="row" style="margin-top:10px"><span class="code">${s.comp.code}</span><button class="sec" id="btnCopy"><span>Kopieer uitnodigingslink</span></button></div><div class="mut" style="margin-top:6px">Ritten ${TEMPO_TXT(t)} · ${s.comp.settings.pickMinutes} min per pick in de draft</div></div>`;
  h += `<div class="grid"><div class="card"><h2>Spelers (${s.players.length}/20)</h2>${s.players.map(p => `<div style="padding:4px 0">${kit(p.color, p.color2)}${esc(p.name)}${p.me ? ' <span class="mut">(jij)</span>' : ''}</div>`).join('')}<div class="mut" style="margin-top:8px">De overige ${20 - s.players.length} ploegen worden AI-ploegen. Wie zijn plan niet indient, laat zijn assistent-ploegleider rijden.</div>`;
  h += s.comp.owner ? `<div style="margin-top:12px"><button id="btnStart"><span>Start de draft</span></button></div>` : '<div class="mut" style="margin-top:12px">Wacht tot de maker de draft start.</div>';
  h += '</div>';
  if (s.comp.owner) h += `<div class="card"><h2>Instellingen</h2>${tempoFields(t)}<div class="row" style="margin-top:8px"><label class="mut">Tijd per pick <input id="pm" type="number" value="${s.comp.settings.pickMinutes}"> min</label><button class="sec" id="btnSet"><span>Bewaren</span></button></div></div>`;
  const me = s.players.find(p => p.me);
  h += `<div class="card"><h2>Jouw ploeg</h2><div class="row"><input id="myName" value="${esc(me.name)}" style="flex:1" maxlength="30">${colorInputs('m', me.color || '#2f7bff', me.color2)}</div><div id="colWarn" class="colorwarn" style="margin-top:6px"></div><div class="row" style="margin-top:8px"><span id="myKit">${kit(me.color, me.color2, true)}</span><button class="sec" id="btnTeam"><span>Bewaren</span></button></div><div class="mut" style="margin-top:8px">De AI-ploegen hebben vaste kleuren. Lijkt er een te hard op die van een speler, dan krijgt die AI-ploeg een andere kleur.</div></div>`;
  h += '</div>';
  if (s.comp.owner) h += `<div class="row" style="margin-bottom:8px"><button class="sec" id="btnReroll"><span>🎲 Nieuw parcours</span></button><span class="mut">Kan tot de draft start. Ook de renners die meedoen aan de draft worden opnieuw geloot.</span></div>`;
  h += courseHtml(s.course, false);
  $('app').innerHTML = h;
  if ($('btnReroll')) $('btnReroll').onclick = async () => { try { await api('reroll', { id: s.comp.id }); toast('Nieuw parcours'); openComp(s.comp.id); } catch (e) { alert(e.message); } };
  const checkCol = () => { const c = $('mc1').value, near = s.players.filter(p => !p.me && p.color && colorDistC(p.color, c) < 120); $('colWarn').textContent = near.length ? 'Lijkt sterk op de kleur van ' + near.map(p => p.name).join(', ') + '.' : ''; $('myKit').innerHTML = kit(c, $('mc2').value, true); };
  $('mc1').oninput = checkCol; $('mc2').oninput = checkCol; checkCol();
  $('btnTeam').onclick = async () => { try { await api('team', { id: s.comp.id, teamName: $('myName').value, color: $('mc1').value, color2: $('mc2').value }); toast('Ploeg bewaard'); openComp(s.comp.id); } catch (e) { alert(e.message); } };
  $('btnCopy').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(link); toast('Link gekopieerd'); };
  if ($('btnStart')) $('btnStart').onclick = async () => { if (!confirm('De draft starten? Daarna kan niemand nog meedoen.')) return; try { await api('start', { id: s.comp.id }); openComp(s.comp.id); } catch (e) { alert(e.message); } };
  if ($('btnSet')) {
    bindTempo();
    $('btnSet').onclick = async () => { const tempo = readTempo(); try { await api('settings', { id: s.comp.id, settings: { tempo, pickMinutes: +$('pm').value } }); toast('Bewaard'); openComp(s.comp.id); } catch (e) { alert(e.message); } };
  }
}

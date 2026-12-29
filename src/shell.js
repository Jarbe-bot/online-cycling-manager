// ---------- online laag: inloggen, competities, lobby, synchroniseren met de server ----------
const ONLINE = { sb: null, token: null, user: null, testUser: null, comp: null, state: null, poll: null, lastKey: '', compId: null };
const DAYS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const TEMPO_TXT = t => !t ? '' : t.mode === 'daily' ? `om ${(t.times || [t.time]).join(', ')}${t.days && t.days.length < 7 ? ' op ' + t.days.map(d => DAYS[d - 1]).join(', ') : ', elke dag'}${t.early ? ', of meteen als iedereen klaar is' : ''}` : t.mode === 'interval' ? `elke ${t.minutes >= 60 && t.minutes % 60 === 0 ? (t.minutes / 60) + ' uur' : t.minutes + ' minuten'}` : `zodra iedereen klaar is (uiterlijk na ${t.maxHours} uur)`;
// speeltempo kiezen: vaste uren (meerdere per dag, gekozen dagen), om de zoveel tijd, of zodra iedereen klaar is
function tempoFields(t = { mode: 'daily', times: ['20:00'] }) {
  const times = (t.times || (t.time ? [t.time] : ['20:00'])).join(', '), days = t.days || [1, 2, 3, 4, 5, 6, 7];
  return `<label class="field"><span>Wanneer wordt er gereden</span><select id="tm"><option value="daily"${t.mode === 'daily' ? ' selected' : ''}>Op vaste uren</option><option value="interval"${t.mode === 'interval' ? ' selected' : ''}>Om de zoveel tijd</option><option value="ready"${t.mode === 'ready' ? ' selected' : ''}>Zodra iedereen klaar is</option></select></label>
    <div id="tmDaily"><label class="field"><span>Uren</span><input id="tmTimes" value="${times}" placeholder="12:00, 18:00, 21:00"></label><div class="field"><span>Dagen</span><div class="daypick">${DAYS.map((d, i) => `<label><input type="checkbox" data-day="${i + 1}"${days.includes(i + 1) ? ' checked' : ''}><span>${d}</span></label>`).join('')}</div></div><div class="help mb12">Eén of meer uren, gescheiden door komma's. Bijvoorbeeld 12:00, 18:00, 21:00 voor drie ritten per dag.</div></div>
    <label id="tmInt" class="field hide"><span>Minuten tussen twee ritten</span><input id="tmMin" type="number" min="1" value="${t.minutes || 60}"></label>
    <label id="tmReady" class="field hide"><span>Uiterlijk na (uren)</span><input id="tmMax" type="number" min="1" value="${t.maxHours || 48}"></label>
    <label id="tmWait" class="check mb8"><input type="checkbox" id="tmWaitCb"${t.mode === 'daily' && t.early ? ' checked' : ''}><span>Meteen rijden als iedereen klaar is</span></label>
    <div class="help mb12" id="tmHelp"></div>`;
}
function bindTempo() { const sync = () => { const v = $('tm').value, e = $('tmWaitCb').checked; $('tmWait').classList.toggle('hide', v !== 'daily'); $('tmHelp').textContent = v !== 'daily' ? 'Zijn alle spelers klaar, dan wordt de rit meteen gereden.' : e ? 'Zijn alle spelers klaar, dan vertrekt de rit meteen. Anders op het vaste uur; wie dan niet ingediend heeft, laat zijn assistent rijden.' : 'De rit vertrekt altijd op het vaste uur, ook als iedereen al klaar is. Tot dan kun je je plan nog aanpassen.'; $('tmDaily').classList.toggle('hide', v !== 'daily'); $('tmInt').classList.toggle('hide', v !== 'interval'); $('tmReady').classList.toggle('hide', v !== 'ready'); }; $('tm').onchange = sync; $('tmWaitCb').onchange = sync; sync(); }
function readTempo() {
  const v = $('tm').value;
  if (v === 'interval') return { mode: 'interval', minutes: +$('tmMin').value };
  if (v === 'ready') return { mode: 'ready', maxHours: +$('tmMax').value };
  const times = $('tmTimes').value.split(/[,; ]+/).map(x => x.trim().replace('.', ':').replace(/^(\d):/, '0$1:')).filter(Boolean);
  return { mode: 'daily', times, days: [...document.querySelectorAll('[data-day]')].filter(c => c.checked).map(c => +c.dataset.day), early: $('tmWaitCb').checked };
}
const STATUS_TXT = { lobby: 'Wacht op start', draft: 'Draft bezig', tour: 'Ronde bezig', done: 'Afgelopen' };
// ploegkleuren tonen
const kit = (c1, c2, big) => jerseySvg(c1 || '#64748b', c2 || '#ffffff', 'kit' + (big ? ' big' : ''));
function teamTag(ti) { const t = G && G.teams && G.teams[ti]; return t ? kit(t.color, t.color2) + esc(t.name) : ''; }
function colorDistC(a, b) { const f = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const [r1, g1, b1] = f(a), [r2, g2, b2] = f(b), rm = (r1 + r2) / 2; return Math.sqrt((2 + rm / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - rm) / 256) * (b1 - b2) ** 2); }
// truikleuren kiezen met een eigen kiezer (geen grijze systeemvenster): verborgen veld + knop met het kleurstaal
const colorBtn = (id, c, label) => `<span class="cpick"><input type="hidden" id="${id}" value="${c}"><button type="button" class="cswatch" data-cp="${id}" data-label="${label}" style="--c:${c}" aria-label="${label}: ${c}"></button></span>`;
const colorInputs = (pre, c1, c2) => `<span class="colors"><span class="mut">Truikleuren</span>${colorBtn(pre + 'c1', c1 || '#ffd400', 'Truikleur')}${colorBtn(pre + 'c2', c2 || '#111111', 'Tweede kleur')}</span>`;
function toast(msg) { document.querySelectorAll('.toast').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 2400); }
function showErr(msg) { const e = document.getElementById('errbox'); if (e) { e.textContent = msg; e.classList.remove('hide'); } else notify(msg); }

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
  ONLINE.pushKey = cfg.push || null;
  pushBoot();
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
  w.innerHTML = ONLINE.user ? `${pushCan() || pushNeedsInstall() ? `<button class="ghost bell${PUSH.on ? ' on' : ''}" id="btnBell" title="Meldingen" aria-label="Meldingen">${BELL}</button>` : ''}<span>${esc(ONLINE.user.email || '')}</span><button class="sec xs" id="btnOut">Uitloggen</button>` : '';
  if ($('btnBell')) $('btnBell').onclick = pushDialog;
  const b = document.getElementById('btnOut');
  if (b) b.onclick = async () => { if (ONLINE.sb) await ONLINE.sb.auth.signOut(); else { localStorage.removeItem('wm-test-user'); ONLINE.testUser = null; } ONLINE.user = null; location.hash = '#/'; route(); };
}

function stopPoll() { if (ONLINE.poll) clearInterval(ONLINE.poll); ONLINE.poll = null; }

async function route() {
  stopPoll(); headerWho();
  const h = location.hash.replace(/^#\/?/, '').split('/');
  if (!ONLINE.user) return renderLogin(h[0] === 'join' ? h[1] : null);
  pushRebind();
  if (h[0] === 'join' && h[1]) return renderHome(h[1].toUpperCase());
  if (h[0] === 'c' && h[1]) return openComp(h[1]);
  renderHome();
}

// ---------- inloggen ----------
function renderLogin(joinCode) {
  if (joinCode) sessionStorage.setItem('wm-join', joinCode);
  const local = !ONLINE.sb;
  paint(`<div class="hero"><div class="eyebrow">21 etappes · 20 ploegen</div><h1>Wielermanager</h1><div class="lead">Draft je ploeg, stippel elke rit je tactiek uit en neem het op tegen je vrienden in een grote ronde.</div></div>
  <div class="card narrow"><h2>${local ? 'Testmodus' : 'Inloggen'}</h2>
  ${local ? '<div class="mut mb8">Er is geen Supabase ingesteld, dus je speelt lokaal met een testnaam.</div><div class="row"><input id="tname" placeholder="Jouw naam" class="grow"><button id="go"><span class="btn-label">Verder <span class="arrow">→</span></span></button></div>'
    : `<div class="mut mb8">Log in met het e-mailadres en wachtwoord dat je kreeg.</div>
       <div class="row mb8"><input id="mail" type="email" placeholder="naam@voorbeeld.be" class="grow" autocomplete="email"></div>
       <div class="row"><input id="pass" type="password" placeholder="Wachtwoord" class="grow" autocomplete="current-password"><button id="go"><span class="btn-label">Inloggen <span class="arrow">→</span></span></button></div>
       <details class="mt12"><summary>Geen wachtwoord? Stuur me een inloglink</summary><div class="mut my6">Je krijgt een link per mail. Supabase verstuurt er gratis maar een paar per uur.</div><button class="sec" id="goLink"><span>Stuur link</span></button><div id="sent" class="mut hide mt8 c-grn">Check je mailbox en klik op de link.</div></details>`}
  <div id="errbox" class="err hide mt8"></div></div>`, 'login');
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
let SHOW_HIDDEN = false;
async function renderHome(joinCode) {
  joinCode = joinCode || sessionStorage.getItem('wm-join') || '';
  sessionStorage.removeItem('wm-join');
  paint('<div class="loading"><span></span></div>', 'loading');
  let mine = [];
  let prefs = {};
  try { [mine, prefs] = await Promise.all([api('mine', {}, 'GET'), api('prefs', {}, 'GET').catch(() => ({}))]); prefs = prefs || {}; } catch (e) { $('app').innerHTML = `<div class="err">${esc(e.message)}</div>`; return; }
  const tempoForm = tempoFields() + `<label class="field"><span>Tijd per draftronde (minuten)</span><input id="pm" type="number" min="1" value="120"></label>`;
  paint(`<div id="errbox" class="err hide"></div>
  <div class="hero"><div class="eyebrow">Welkom terug</div><h1>Jouw ronde</h1><div class="lead">Open een competitie, doe mee met een code of start een nieuwe grote ronde met je vrienden.</div></div>
  ${pushPromptHtml()}
  <div class="grid">
    <div class="card"><h2>Mijn competities</h2>${mine.filter(c => !c.superseded && (!c.hidden || SHOW_HIDDEN)).length ? mine.filter(c => !c.superseded && (!c.hidden || SHOW_HIDDEN)).map(c => `<a class="list-comp${c.hidden ? ' is-hidden' : ''}" href="#/c/${c.id}"><div><b>${esc(c.name)}${c.season > 1 ? ` <span class="mut">· seizoen ${c.season}</span>` : ''}</b><div class="mut">${esc(c.team_name || '')} · ${c.players} speler${c.players === 1 ? '' : 's'} · ${STATUS_TXT[c.status]}${c.status === 'tour' ? ' · ' + c.stage_no + ' ritten gereden' : ''}</div></div><span class="row"><span class="pill">${c.code}</span>${c.hidden ? `<button class="ghost xs" data-unhide="${c.id}" title="Terug tonen in je lijst">↺</button>` : `<button class="ghost xs" data-del="${c.id}" data-name="${esc(c.name)}" data-owner="${c.owner ? 1 : ''}" data-keep="${c.series && c.status === 'done' ? 1 : ''}" title="Verbergen uit je lijst">✕</button>`}<span class="go">→</span></span></a>`).join('') : '<div class="empty">Nog geen competities. Maak er een of doe mee met een code.</div>'}${mine.some(c => c.hidden && !c.superseded) ? `<button class="ghost sm mt8" id="btnHidden">${SHOW_HIDDEN ? 'Verborgen competities niet meer tonen' : 'Verborgen competities tonen (' + mine.filter(c => c.hidden && !c.superseded).length + ')'}</button>` : ''}</div>
    <div>
      <div class="card"><h2>Meedoen</h2><label class="field"><span>Code</span><input id="jcode" placeholder="CODE" maxlength="6" value="${esc(joinCode)}" class="code-input"></label><label class="field"><span>Naam van je ploeg</span><input id="jteam" placeholder="Bv. Bluebike - Watergroep" value="${esc(prefs.teamName || '')}"></label><div class="row between">${colorInputs('j', prefs.color || '#2f7bff', prefs.color2 || '#ffffff')}<button id="btnJoin"><span class="btn-label">Meedoen <span class="arrow">→</span></span></button></div></div>
      <div class="card"><h2>Nieuwe competitie</h2><label class="field"><span>Naam van de competitie</span><input id="cname" placeholder="Bv. Tour van de vrienden"></label><label class="field"><span>Naam van je ploeg</span><input id="cteam" placeholder="Naam van je ploeg" value="${esc(prefs.teamName || '')}"></label><div class="field">${colorInputs('c', prefs.color || '#ffd400', prefs.color2 || '#111111')}</div>${tempoForm}<button id="btnCreate"><span class="btn-label">Competitie aanmaken <span class="arrow">→</span></span></button></div>
    </div>
  </div>`, 'home');
  bindTempo();
  bindPushPrompt();
  // verbergen kan iedereen (alleen voor jezelf); echt verwijderen alleen de maker, en nooit een afgelopen seizoen van een reeks (historiek)
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = async e => {
    e.preventDefault(); e.stopPropagation();
    const canDel = b.dataset.owner && !b.dataset.keep;
    const r = await askDialog({ eyebrow: 'Competitie verbergen', title: esc(b.dataset.name), body: 'Ze verdwijnt uit jouw lijst. Voor de andere spelers verandert er niets, en de uitslagen en de historiek blijven bewaard. Je kunt ze altijd terug tonen.' + (b.dataset.owner && b.dataset.keep ? ' Dit seizoen hoort bij jullie historiek, dus verwijderen kan niet.' : ''), ok: 'Verbergen', cancel: 'Annuleren', check: canDel ? 'Ook echt verwijderen, voor iedereen (kan niet ongedaan gemaakt worden)' : '' });
    if (!r) return;
    try { if (canDel && r.checked) { await api('remove', { id: b.dataset.del }); toast('Competitie verwijderd'); } else { await api('hide', { id: b.dataset.del }); toast('Verborgen uit je lijst'); } renderHome(); } catch (err) { notify(err.message); }
  });
  document.querySelectorAll('[data-unhide]').forEach(b => b.onclick = async e => { e.preventDefault(); e.stopPropagation(); try { await api('hide', { id: b.dataset.unhide, hidden: false }); renderHome(); } catch (err) { notify(err.message); } });
  if ($('btnHidden')) $('btnHidden').onclick = () => { SHOW_HIDDEN = !SHOW_HIDDEN; renderHome(); };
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
const stateKey = s => [s.comp.status, s.comp.stage_no, s.game && s.game.draft && s.game.draft.log ? s.game.draft.log.length : 0, s.game && s.game.waiting ? s.game.waiting.join(',') : '', s.game && s.game.draft ? s.game.draft.myChoice : '',
  s.comp.status === 'lobby' ? JSON.stringify([s.players.map(p => [p.name, p.color, p.color2]), (s.course || []).map(c => c.type + c.km), s.comp.settings, s.comp.name]) : ''].join('|');

async function openComp(id, keepTab, pre) {
  ONLINE.compId = id;
  if (!pre && (!ONLINE.state || ONLINE.state.comp.id !== id)) paint('<div class="loading"><span></span></div>', 'loading');
  let s = pre; // pre: de stand die de server net meestuurde (na een keuze), dan hoeven we niet opnieuw te vragen
  if (!s) try { s = await api('state', { id }, 'GET'); } catch (e) { $('app').innerHTML = `<div class="err">${esc(e.message)}</div><a href="#/">Terug</a>`; return; }
  const changed = !ONLINE.state || stateKey(ONLINE.state) !== stateKey(s);
  const prevStage = ONLINE.state && ONLINE.state.comp.id === id ? ONLINE.state.comp.stage_no : null;
  ONLINE.state = s;
  ONLINE.lastKey = stateKey(s);
  if (s.comp.status === 'lobby') { renderLobby(s); }
  else {
    G = hydrate(s);
    if (changed) {
      SUGG = null; OPEN_REACT = null; OPEN_RIDER = null; ONLINE.savedTxt = '';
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
  if (s.game.draft && s.game.draft.mode === 'shuffle') { // sets: iedereen kiest tegelijk
    const open = (s.game.waiting || []).includes(s.myTeam), key = s.game.draft.round + ':' + open;
    const changed = ONLINE.lastTurn !== undefined && ONLINE.lastTurn !== key;
    ONLINE.lastTurn = key;
    document.title = open ? '▶ Kies je renner · Wielermanager' : 'Wielermanager';
    if (changed && open) toast(`Ronde ${s.game.draft.round + 1}: kies je renner`);
    return;
  }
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
  return s.players.slice().sort((a, b) => (b.ready - a.ready) || a.name.localeCompare(b.name)).map(p => `<span class="chip ${p.ready ? 'ready' : p.hasPlan ? 'busy' : ''}" title="${p.ready ? 'ingediend' : p.hasPlan ? 'bezig' : 'nog niets'}"><span class="dot"></span>${p.team != null && G ? teamTag(p.team) : esc(p.name)}${p.me ? ' <span class="mut">(jij)</span>' : ''}</span>`).join('');
}
const andList = a => a.length <= 1 ? a.join('') : a.length === 2 ? a.join(' en ') : a.slice(0, 2).join(', ') + ' en ' + (a.length - 2) + ' andere' + (a.length > 3 ? 'n' : '');
// wat de hoofdknop zegt: indienen, of na het indienen op wie we nog wachten
function readyLabel() {
  const s = ONLINE.state, others = s.players.filter(p => !p.me && !p.ready).map(p => esc(p.name));
  if (!s.myReady) return TAB === 'plan' ? 'Plan indienen <span class="arrow">→</span>' : `Etappe ${(upcomingStage(G) || {}).no || ''} plannen <span class="arrow">→</span>`; // buiten het plan: eerst naar het plan, niet blind indienen
  return `<span class="waitdot"></span>${others.length ? 'Wachten op ' + andList(others) : s.comp.settings.tempo && s.comp.settings.tempo.mode === 'daily' && !s.comp.settings.tempo.early && s.comp.deadline ? 'Iedereen klaar · rit om ' + new Date(s.comp.deadline).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Brussels' }) : s.comp.deadline ? 'Klaar · rit vertrekt straks' : 'Rit vertrekt'}`;
}
function updateStatusBits() {
  const el = document.getElementById('chips'); if (el) el.innerHTML = playersChips();
  const b = $('btnReady'); if (b && ONLINE.state.myReady) { const l = b.querySelector('.btn-label'), nw = readyLabel(); if (l && l.innerHTML !== nw) l.outerHTML = `<span class="btn-label">${nw}</span>`; }
  tickClock();
}

// statusbalk boven de tabs tijdens de ronde, zoals een titel op tv
function statusBarHtml(up) {
  const s = ONLINE.state, t = s.comp.settings.tempo, st = up.stage, fam = FAM[st.type];
  const deadline = s.comp.deadline ? new Date(s.comp.deadline) : null;
  const dl = deadline ? deadline.toLocaleString('nl-BE', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const btns = s.myReady
    ? `<button class="waiting" id="btnReady" aria-disabled="true"><span class="btn-label">${readyLabel()}</span></button><button class="sec sm" id="btnEdit"><span class="btn-label">Toch nog wijzigen</span></button>`
    : `<button id="btnReady"><span class="btn-label">${readyLabel()}</span></button><div class="saved" id="saved">${ONLINE.savedTxt || (s.myPlan ? 'Concept bewaard' : 'Wijzigingen worden vanzelf bewaard')}</div>`;
  return `<div class="racebar"><div class="no"><small>Etappe</small><b>${up.no}</b></div>
    <div class="mid"><div class="title"><h1>${SUB_NAME[st.type]}</h1>${up.restBefore ? '<span class="pill restpill">na rustdag</span>' : ''}<span class="pill ${fam}">${st.km} km</span><span class="mut">${weatherTxt(st.weather)}</span></div>
      <div class="meta">${esc(s.comp.name)}${seasonOf(s.comp) > 1 ? ' · seizoen ' + seasonOf(s.comp) : ''} · ritten ${TEMPO_TXT(t)}${dl ? ' · deadline ' + dl : ''}</div><div id="chips" class="chips">${playersChips()}</div></div>
    <div class="act">${deadline ? `<div class="clock"><small>${t && t.mode === 'ready' ? 'Uiterlijk over' : 'Vertrek over'}</small><span class="cd">${fmtLeft(deadline - Date.now())}</span></div>` : ''}<div class="btns">${btns}</div></div></div>`;
}
function bindStatusBar() {
  const b = $('btnReady'), e = $('btnEdit');
  if (b) b.onclick = () => { if (ONLINE.state.myReady) return; if (TAB !== 'plan') { TAB = 'plan'; OPEN_REACT = null; renderStagePlan(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; } submitPlan(true); };
  if (e) e.onclick = unsubmit;
  tickClock();
}
// ook als het plan-tabblad nog niet open was: dan geldt het voorstel van de assistent
const planJson = () => { normalize(defaultPlan()); return JSON.parse(JSON.stringify(PLAN, (k, v) => v instanceof Set ? [...v] : v)); };
// automatisch bewaren als concept: zo gaat er nooit iets verloren, en zien de anderen dat je bezig bent
function setSaved(t) { ONLINE.savedTxt = t; const el = $('saved'); if (el) el.textContent = t; }
function planChanged() {
  const s = ONLINE.state; if (!s || s.myReady || s.comp.status !== 'tour') return;
  setSaved('Bewaren…');
  clearTimeout(ONLINE.saveT);
  ONLINE.saveT = setTimeout(() => { ONLINE.saving = autoSave().finally(() => ONLINE.saving = null); }, 1200);
}
async function autoSave() {
  const s = ONLINE.state; if (!s || s.myReady || !PLAN) return;
  const up = upcomingStage(G); if (!up) return;
  try { const plan = planJson(); await api('plan', { id: ONLINE.compId, stageNo: up.no, plan, ready: false }); s.myPlan = plan; setSaved('Concept bewaard'); }
  catch (e) { setSaved('Niet bewaard'); if (/al gereden|niet gekoerst/.test(e.message)) openComp(ONLINE.compId, true); }
}
async function submitPlan(ready) {
  const up = upcomingStage(G);
  clearTimeout(ONLINE.saveT);
  if (ONLINE.saving) await ONLINE.saving.catch(() => { });
  const b = $('btnReady');
  if (b && ready) { b.classList.add('waiting'); b.innerHTML = '<span class="btn-label"><span class="waitdot"></span>Indienen…</span>'; }
  try {
    const plan = planJson();
    await api('plan', { id: ONLINE.compId, stageNo: up.no, plan, ready });
    ONLINE.state.myReady = ready; ONLINE.state.myPlan = plan; ONLINE.savedTxt = '';
    OPEN_RIDER = null; OPEN_REACT = null;
    toast(ready ? 'Plan ingediend' : 'Plan bewaard');
    openComp(ONLINE.compId, true);
  } catch (e) { notify(e.message); openComp(ONLINE.compId, true); }
}
// terug naar "bezig": kan zolang de rit niet vertrokken is
async function unsubmit() {
  const up = upcomingStage(G), b = $('btnEdit');
  if (b) b.innerHTML = '<span class="btn-label"><span class="waitdot"></span>Even geduld…</span>';
  try {
    await api('plan', { id: ONLINE.compId, stageNo: up.no, plan: ONLINE.state.myPlan || planJson(), ready: false });
    ONLINE.state.myReady = false; ONLINE.savedTxt = 'Je bent terug bezig';
    toast('Je kan je plan weer aanpassen');
  } catch (e) { toast(/al gereden/.test(e.message) ? 'Te laat: de rit is al vertrokken' : e.message); }
  openComp(ONLINE.compId, true);
}

// ---------- lobby ----------
function renderLobby(s) {
  const link = location.origin + location.pathname + '#/join/' + s.comp.code;
  const t = s.comp.settings.tempo || {};
  let h = `<div class="hero"><div class="eyebrow">Competitie · ${seasonOf(s.comp) > 1 ? 'seizoen ' + seasonOf(s.comp) + ' · ' : ''}wacht op start</div><h1>${esc(s.comp.name)}</h1><div class="row mt12"><span class="code">${s.comp.code}</span><button class="sec" id="btnCopy"><span class="btn-label">Uitnodigingslink kopiëren</span></button></div><div class="lead">Ritten ${TEMPO_TXT(t)} · ${s.comp.settings.pickMinutes} min per draftronde</div></div>`;
  h += `<div class="grid"><div class="card"><h2>Spelers <span class="mut">${s.players.length} van 20</span></h2><div class="players">${s.players.map(p => `<div class="pl">${kit(p.color, p.color2, true)}<div><b>${esc(p.name)}</b>${p.me ? ' <span class="mut">(jij)</span>' : ''}</div></div>`).join('')}</div><div class="help">De overige ${20 - s.players.length} ploegen worden AI-ploegen. Wie zijn plan niet indient, laat zijn assistent-ploegleider rijden.</div>`;
  h += s.comp.owner ? `<button class="mt16" id="btnStart"><span class="btn-label">Start de draft <span class="arrow">→</span></span></button>` : '<div class="help mt12">Wacht tot de maker de draft start.</div>';
  h += '</div>';
  const me = s.players.find(p => p.me);
  h += `<div class="card"><h2>Jouw ploeg</h2><label class="field"><span>Ploegnaam</span><input id="myName" value="${esc(me.name)}" maxlength="30"></label><div class="row between">${colorInputs('m', me.color || '#2f7bff', me.color2)}<span id="myKit">${kit(me.color, me.color2, true)}</span></div><div id="colWarn" class="colorwarn mt6"></div><button class="sec mt12" id="btnTeam"><span class="btn-label">Bewaren</span></button><div class="help">De AI-ploegen hebben vaste kleuren. Lijkt er een te hard op die van een speler, dan krijgt die AI-ploeg een andere kleur.</div></div>`;
  if (s.comp.owner) h += `<div class="card"><h2>Instellingen</h2>${tempoFields(t)}<label class="field"><span>Tijd per pick (minuten)</span><input id="pm" type="number" value="${s.comp.settings.pickMinutes}"></label><button class="sec" id="btnSet"><span class="btn-label">Bewaren</span></button></div>`;
  h += '</div>';
  if (s.comp.owner) h += `<div class="row mb12"><button class="sec" id="btnReroll"><span class="btn-label">Nieuw parcours loten</span></button><span class="mut">Kan tot de draft start. Ook de renners die meedoen aan de draft worden opnieuw geloot.</span></div>`;
  h += courseHtml(s.course, false);
  if (seasonOf(s.comp) > 1) h += histHtml(loadHist(s.comp.id, () => renderLobby(ONLINE.state)));
  paint(h, 'lobby' + s.comp.id);
  if ($('btnReroll')) $('btnReroll').onclick = async () => { try { await api('reroll', { id: s.comp.id }); toast('Nieuw parcours'); openComp(s.comp.id); } catch (e) { notify(e.message); } };
  const checkCol = () => { const c = $('mc1').value, near = s.players.filter(p => !p.me && p.color && colorDistC(p.color, c) < 120); $('colWarn').textContent = near.length ? 'Lijkt sterk op de kleur van ' + near.map(p => p.name).join(', ') + '.' : ''; $('myKit').innerHTML = kit(c, $('mc2').value, true); };
  $('mc1').oninput = checkCol; $('mc2').oninput = checkCol; checkCol();
  $('btnTeam').onclick = async () => { try { await api('team', { id: s.comp.id, teamName: $('myName').value, color: $('mc1').value, color2: $('mc2').value }); toast('Ploeg bewaard'); openComp(s.comp.id); } catch (e) { notify(e.message); } };
  $('btnCopy').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(link); toast('Link gekopieerd'); };
  if ($('btnStart')) $('btnStart').onclick = async () => { if (!(await askDialog({ eyebrow: 'Klaar om te beginnen?', title: 'De draft starten', body: 'Daarna kan niemand nog meedoen. De overige ploegen worden AI-ploegen.', ok: 'Start de draft', cancel: 'Nog wachten' }))) return; try { await api('start', { id: s.comp.id }); openComp(s.comp.id); } catch (e) { notify(e.message); } };
  if ($('btnSet')) {
    bindTempo();
    $('btnSet').onclick = async () => { const tempo = readTempo(); try { await api('settings', { id: s.comp.id, settings: { tempo, pickMinutes: +$('pm').value } }); toast('Bewaard'); openComp(s.comp.id); } catch (e) { notify(e.message); } };
  }
}

// ---------- pushmeldingen ----------
const PUSH = { on: false, sub: null, reg: null };
const BELL = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3a5 5 0 0 0-5 5v3.2c0 .9-.3 1.8-.9 2.5L5 15h14l-1.1-1.3a3.9 3.9 0 0 1-.9-2.5V8a5 5 0 0 0-5-5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 18a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushCan = () => !!(ONLINE.pushKey && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
const pushNeedsInstall = () => isIOS() && !isStandalone(); // op iPhone werken meldingen pas vanaf het beginscherm
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function pushBoot() {
  if (!('serviceWorker' in navigator)) return;
  try {
    PUSH.reg = await navigator.serviceWorker.register('/sw.js');
    navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'open') { const u = new URL(e.data.url, location.origin); if (u.hash) location.hash = u.hash; } });
    if (!pushCan()) return;
    PUSH.sub = await PUSH.reg.pushManager.getSubscription();
    PUSH.on = !!PUSH.sub && Notification.permission === 'granted';
    headerWho();
  } catch (e) { console.warn('service worker', e); }
}
// na het inloggen het toestel (opnieuw) aan deze gebruiker koppelen
async function pushRebind() { if (PUSH.on && PUSH.sub && ONLINE.user && !PUSH.bound) { PUSH.bound = true; try { await api('pushSub', { sub: PUSH.sub.toJSON() }); } catch (e) { PUSH.bound = false; } } }
async function pushEnable() {
  if (pushNeedsInstall()) return installDialog();
  if (!pushCan()) return notify('Deze browser kan geen meldingen tonen. Probeer Chrome, Edge, Firefox of Safari.', 'Geen meldingen mogelijk');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return notify(perm === 'denied' ? 'Je hebt meldingen voor deze site geblokkeerd. Zet ze aan via het slotje naast het adres (of de instellingen van je browser) en probeer opnieuw.' : 'Je gaf nog geen toestemming.', 'Meldingen staan uit');
  try {
    const reg = PUSH.reg || await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    PUSH.sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(ONLINE.pushKey) });
    await api('pushSub', { sub: PUSH.sub.toJSON() });
    PUSH.on = true; PUSH.bound = true; headerWho();
    try { localStorage.setItem('wm-push-ask', 'done'); } catch (e) { }
    toast('Meldingen staan aan');
    api('pushTest').catch(() => { });
    const card = $('pushCard'); if (card) card.remove();
  } catch (e) { notify('Het aanzetten lukte niet: ' + e.message, 'Meldingen staan uit'); }
}
async function pushDisable() {
  try { if (PUSH.sub) { await api('pushUnsub', { endpoint: PUSH.sub.endpoint }); await PUSH.sub.unsubscribe(); } } catch (e) { }
  PUSH.sub = null; PUSH.on = false; PUSH.bound = false; headerWho(); toast('Meldingen staan uit');
}
async function pushDialog() {
  if (!PUSH.on) return pushEnable();
  const ok = await askDialog({ eyebrow: 'Meldingen', title: 'Meldingen staan aan', body: 'Je krijgt een melding als jij aan de beurt bent in de draft, als een rit gereden is, een uur voor de deadline als je nog niet ingediend hebt, en als iedereen op jou wacht.', ok: 'Stuur een testmelding', cancel: 'Uitzetten' });
  if (ok) { try { const r = await api('pushTest'); toast(r.sent ? 'Testmelding verstuurd' : 'Geen toestel gevonden'); } catch (e) { notify(e.message); } }
  else if (ok === false) pushDisable();
}
function installDialog() {
  return askDialog({ eyebrow: 'Meldingen op iPhone', title: 'Eerst op je beginscherm', body: `<ol class="steps"><li>Tik onderaan in Safari op <b>Deel</b> (het vierkantje met de pijl omhoog).</li><li>Kies <b>Zet op beginscherm</b> en tik op <b>Voeg toe</b>.</li><li>Open Wielermanager vanaf je beginscherm, log in en tik op het belletje.</li></ol><div class="mut">Apple laat meldingen van websites alleen toe vanaf het beginscherm (iOS 16.4 of nieuwer).</div>`, ok: 'Begrepen', cancel: '' });
}
function pushPromptHtml() {
  let asked = null; try { asked = localStorage.getItem('wm-push-ask'); } catch (e) { }
  if (PUSH.on || asked || !(pushCan() || pushNeedsInstall())) return '';
  return `<div class="card pushcard" id="pushCard"><div class="bellbig">${BELL}</div><div class="grow"><b>Mis je beurt niet</b><div class="mut">Krijg een melding als jij aan de beurt bent en als een rit gereden is. Zo kan je spelen zonder telkens te kijken.</div></div><div class="row"><button class="ghost sm" id="pushLater">Later</button><button id="pushOn"><span class="btn-label">${pushNeedsInstall() ? 'Hoe?' : 'Meldingen aanzetten'} <span class="arrow">→</span></span></button></div></div>`;
}
function bindPushPrompt() {
  if ($('pushOn')) $('pushOn').onclick = pushEnable;
  if ($('pushLater')) $('pushLater').onclick = () => { try { localStorage.setItem('wm-push-ask', 'later'); } catch (e) { } $('pushCard').remove(); };
}

// ---------- kleurkiezer ----------
const PALETTE = ['#ffd31a', '#ff8a1f', '#e3322b', '#c8102e', '#ff5d8f', '#e000e0', '#6b21a8', '#4f46e5', '#1d4ed8', '#0058a3', '#00a9e0', '#7cc6f2', '#0f766e', '#1fb35a', '#84cc16', '#c0e080', '#2f5d1f', '#3b2416', '#b5651d', '#c9a227', '#9aa1ad', '#1a1a1a', '#f5f5f5', '#ffffff'];
const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (r, g, b) => '#' + [r, g, b].map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
function rgb2hsv([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx]; }
function hsv2rgb(h, s, v) { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5) * 255, f(3) * 255, f(1) * 255]; }
let CP = null;
function closePicker() { if (!CP) return; CP.el.remove(); document.removeEventListener('pointerdown', CP.out, true); document.removeEventListener('keydown', CP.key); CP = null; }
function openPicker(id, btn) {
  closePicker();
  const inp = $(id), other = $(id.endsWith('c1') ? id.slice(0, -1) + '2' : id.slice(0, -1) + '1');
  let [h, sv, v] = rgb2hsv(hex2rgb(inp.value));
  const el = document.createElement('div'); el.className = 'cpop'; el.setAttribute('role', 'dialog');
  el.innerHTML = `<div class="cp-h"><b>${btn.dataset.label}</b><span class="cp-prev"></span></div>
    <div class="cp-pal">${PALETTE.map(c => `<button type="button" style="--c:${c}" data-c="${c}" aria-label="${c}"></button>`).join('')}</div>
    <div class="cp-sv"><i></i></div><input type="range" class="cp-hue" min="0" max="359" aria-label="Tint">
    <div class="cp-f"><label><span>#</span><input class="cp-hex" maxlength="7" spellcheck="false"></label><button type="button" class="sm cp-ok"><span class="btn-label">Klaar</span></button></div>`;
  document.body.appendChild(el);
  const svBox = el.querySelector('.cp-sv'), knob = svBox.querySelector('i'), hue = el.querySelector('.cp-hue'), hexIn = el.querySelector('.cp-hex'), prev = el.querySelector('.cp-prev');
  const paint = (from) => {
    const c = rgb2hex(...hsv2rgb(h, sv, v));
    svBox.style.setProperty('--h', `hsl(${h},100%,50%)`); knob.style.left = sv * 100 + '%'; knob.style.top = (1 - v) * 100 + '%'; knob.style.background = c;
    if (from !== 'hue') hue.value = Math.round(h);
    if (from !== 'hex') hexIn.value = c.slice(1);
    el.querySelectorAll('[data-c]').forEach(b => b.classList.toggle('on', b.dataset.c === c));
    const c1 = id.endsWith('c1') ? c : other ? other.value : c, c2 = id.endsWith('c2') ? c : other ? other.value : '#fff';
    prev.innerHTML = jerseySvg(c1, c2, 'kit big');
    inp.value = c; btn.style.setProperty('--c', c); btn.setAttribute('aria-label', btn.dataset.label + ': ' + c);
    inp.dispatchEvent(new Event('input'));
  };
  const setHex = c => { [h, sv, v] = rgb2hsv(hex2rgb(c)); };
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { setHex(b.dataset.c); paint(); });
  hue.oninput = () => { h = +hue.value; paint('hue'); };
  hexIn.oninput = () => { const x = hexIn.value.replace(/[^0-9a-f]/gi, ''); if (x.length === 6) { setHex('#' + x.toLowerCase()); paint('hex'); } };
  const drag = e => { const r = svBox.getBoundingClientRect(); sv = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); v = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); paint(); };
  svBox.onpointerdown = e => { svBox.setPointerCapture(e.pointerId); drag(e); svBox.onpointermove = drag; };
  svBox.onpointerup = () => { svBox.onpointermove = null; };
  el.querySelector('.cp-ok').onclick = closePicker;
  // plaatsen: onder de knop, binnen het scherm; op gsm als blad onderaan
  const r = btn.getBoundingClientRect(), W = 268;
  if (window.innerWidth > 640) { el.style.left = Math.min(window.innerWidth - W - 12, Math.max(12, r.left + r.width / 2 - W / 2)) + 'px'; const below = r.bottom + 8, hgt = el.offsetHeight; el.style.top = (below + hgt > window.innerHeight - 8 ? Math.max(8, r.top - hgt - 8) : below) + 'px'; }
  else el.classList.add('sheetmode');
  paint();
  CP = { el, out: e => { if (!el.contains(e.target) && e.target !== btn) closePicker(); }, key: e => { if (e.key === 'Escape') closePicker(); } };
  setTimeout(() => { document.addEventListener('pointerdown', CP.out, true); document.addEventListener('keydown', CP.key); }, 0);
}
document.addEventListener('click', e => { const b = e.target.closest('[data-cp]'); if (b) { e.preventDefault(); CP && CP.el && CP.id === b.dataset.cp ? closePicker() : (openPicker(b.dataset.cp, b), CP && (CP.id = b.dataset.cp)); } });
window.addEventListener('scroll', () => { if (CP && !CP.el.classList.contains('sheetmode')) closePicker(); }, { passive: true });
window.addEventListener('hashchange', closePicker);

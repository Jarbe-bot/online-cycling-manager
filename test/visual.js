// Visuele test: maakt screenshots van alle schermen (desktop en gsm) en test indienen / terug wijzigen.
// Start eerst: PORT=3123 node test/dev-server.js   Gebruik: node test/visual.js /map/voor/screenshots
const puppeteer = require('puppeteer-core');
const BASE = 'http://localhost:3123', out = process.argv[2] || '/tmp/shots';
const call = async (u, a, input = {}, method = 'POST') => {
  const r = await fetch(BASE + '/api/game?a=' + a + (method === 'GET' ? '&' + new URLSearchParams(input) : ''), { method, headers: { 'Content-Type': 'application/json', 'x-test-user': u }, body: method === 'GET' ? undefined : JSON.stringify(input) });
  const j = await r.json(); if (!r.ok) throw new Error(a + ': ' + j.error); return j;
};
const simplePlan = team => ({ roles: Object.fromEntries(team.riders.filter(r => !r.out).map((r, i, a) => [r.id, { role: i === 0 ? 'kopman' : 'knecht', protect: i === 0 ? null : a[0].id, pos: i }])), gels: [], work: 'auto' });
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const { id, code } = await call('jarne', 'create', { name: 'Tour van de vrienden', teamName: 'Jarne Racing', color: '#ffd400', color2: '#111111', settings: { tempo: { mode: 'daily', early: true, times: ['12:00', '18:00', '21:00'] }, pickMinutes: 60 } });
  await call('bart', 'join', { code, teamName: 'Bart Cycling', color: '#c8102e', color2: '#ffffff' });
  await call('pieter', 'join', { code, teamName: 'Pieter Pro Team', color: '#0f766e', color2: '#f8fafc' });
  let stop = false; const hold = { pieter: true };
  const bot = async u => { while (!stop) { try { const s = await call(u, 'state', { id }, 'GET'); if (s.comp.status === 'draft' && s.game.waiting.includes(s.myTeam)) await call(u, 'pick', { id, riderId: s.game.draft.set[0].id }); if (s.comp.status === 'tour' && !s.myReady && !hold[u]) await call(u, 'plan', { id, stageNo: s.comp.stage_no + 1, plan: simplePlan(s.game.teams[s.myTeam]), ready: true }); if (s.comp.status === 'done') return; } catch (e) { } await wait(300); } };
  bot('bart'); bot('pieter');
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage(); await page.setRequestInterception(true); page.on('request', q => q.url().startsWith('http://localhost') ? q.continue() : q.abort());
  const errors = []; page.on('pageerror', e => { errors.push(e.message); if (errors.length < 3) console.log('PAGEERROR', e.message); }); page.on('dialog', d => d.accept());
  const shot = async (n, full) => { await wait(700); await page.screenshot({ path: `${out}/${n}.png`, fullPage: !!full }); };
  await page.setViewport({ width: 1366, height: 900 });
  await page.goto(BASE + '/'); await page.evaluate(() => localStorage.setItem('wm-test-user', 'jarne'));
  await page.goto(BASE + '/?t=1#/'); await page.waitForSelector('.list-comp'); await shot('v01-home');
  await page.goto(BASE + '/?t=2#/c/' + id); await page.waitForSelector('#btnStart'); await shot('v02-lobby');
  await page.click('#btnStart'); await page.waitForSelector('.dlg [data-a="1"]'); await page.click('.dlg [data-a="1"]');
  let picks = 0;
  for (let k = 0; k < 400; k++) {
    await wait(250);
    const st = await page.evaluate(() => ONLINE.state && { status: ONLINE.state.comp.status, mine: ONLINE.state.game && (ONLINE.state.game.waiting || []).includes(ONLINE.state.myTeam) });
    if (!st) continue; if (st.status !== 'draft') break;
    if (st.mine) { if (picks === 2) { await shot('v03-draft'); await page.evaluate(() => { const p = document.querySelector('.picked'); if (p) p.scrollIntoView({ block: 'center' }); }); await shot('v03c-gekozen'); await page.evaluate(() => window.scrollTo(0, 0)); } if (!(await page.evaluate(() => { const e = document.querySelector('[data-pick]:not(.locked)'); if (e) e.click(); return !!e; }))) { await page.evaluate(() => openComp(ONLINE.compId, true)); continue; } await page.waitForSelector('.dlg [data-a="1"]'); if (picks === 2 && typeof shot === 'function') await shot('v03b-kiezen'); await page.click('.dlg [data-a="1"]'); picks++; await wait(500); } else await page.evaluate(() => openComp(ONLINE.compId, true));
  }
  await page.waitForSelector('.racebar'); await page.evaluate(() => { TAB = 'plan'; renderStagePlan(); });
  await shot('v04-plan');
  await page.click('.rr-head'); await shot('v05-plan-open');
  await page.click('[data-tab="info"]'); await shot('v07-rit', true);
  await page.click('[data-tab="pred"]'); await shot('v08-voorspelling');
  await page.click('[data-tab="plan"]'); await wait(1600); // concept wordt bewaard
  const saved = await page.evaluate(() => $('saved') && $('saved').textContent);
  await page.evaluate(() => { if (TAB !== 'plan') $('btnReady').click(); }); await new Promise(r => setTimeout(r, 300)); await page.click('#btnReady'); await wait(1200); await page.waitForSelector('#btnEdit'); await shot('v09-ingediend');
  const label = await page.evaluate(() => $('btnReady').textContent);
  await page.click('#btnEdit'); await wait(1200);
  const back = await page.evaluate(() => !ONLINE.state.myReady && !document.querySelector('.plan.locked'));
  await shot('v10-terug-bezig');
  await page.evaluate(() => { if (TAB !== 'plan') $('btnReady').click(); }); await new Promise(r => setTimeout(r, 300)); await page.click('#btnReady'); await wait(800);
  hold.pieter = false;
  for (let k = 0; k < 60; k++) { await wait(500); const no = await page.evaluate(() => ONLINE.state.comp.stage_no); if (no >= 1) break; }
  await page.waitForSelector('.live'); await wait(3500); await shot('v11-live');
  await page.click('#liveFast'); await page.waitForFunction(() => document.querySelector('.liveprof.zoomed') || document.querySelector('#livePodium .podium'), { timeout: 60000 }); await wait(900); await shot('v12a-finale');
  await wait(4500); await shot('v12b-finale-laat');
  await page.waitForSelector('.podium', { timeout: 150000 }); await shot('v12-live-finish');
  // kopgroep testen: dezelfde rit, maar met drie renners die samen 50" voor de rest aankomen
  await page.evaluate(() => { const L = JSON.parse(JSON.stringify(LASTLOG)); L.vluchtWon = false; L.vlucht = []; L.full.forEach((x, i) => x.gap = i < 3 ? i * 3 : i < 6 ? 40 + i : i < 120 ? 120 + i * 0.1 : i < 140 ? 215 + i * 0.1 : 1500 + i * 0.1); L.echelon = { gap: 95, caught: L.full.slice(120, 140).map(x => x.id) }; L.no = 99; stopLive(); $('app').querySelector('.live') ? $('app').querySelector('.live').outerHTML = liveHtml(L) : 0; runLive(L, () => {}); window.__L = L; });
  await page.waitForFunction(() => document.querySelector('.grp.sel') && !document.querySelector('.grp.sel.hide') && parseFloat(document.querySelector('.grp.sel').style.left) > 1, { timeout: 60000 }).catch(() => console.log('(geen kopgroep: tijdrit)')); await wait(900); await page.screenshot({ path: `${out}/v12c-kopgroep.png` });
  await page.waitForFunction(() => document.querySelector('.liveprof.zoomed'), { timeout: 60000 }).catch(() => {}); await wait(6000); await page.screenshot({ path: `${out}/v12d-kopgroep-finale.png` });
  // vlucht van de dag: een renner van mij erin, de vlucht haalt het, twee renners lossen
  await page.evaluate(() => { stopLive(); const L = JSON.parse(JSON.stringify(LASTLOG)); const my = G.teams[G.human].riders.find(r => !r.out).id;
    L.full = L.full.filter(x => x.id !== my); L.full.splice(2, 0, { id: my, gap: 0 }); L.full.forEach((x, i) => x.gap = [0, 2, 4, 6, 48, 75][i] ?? 300 + i * 0.1);
    L.vlucht = L.full.slice(0, 6).map(x => x.id); L.vluchtWon = true; L.echelon = null; L.profile = L.profile === 'TT' ? 'H' : L.profile; L.no = 98;
    $('app').querySelector('.live') ? $('app').querySelector('.live').outerHTML = liveHtml(L) : 0; runLive(L, () => {}); });
  await page.waitForFunction(() => document.querySelector('#liveBreak') && !document.querySelector('#liveBreak.hide'), { timeout: 30000 }).catch(() => {}); await wait(2500);
  await page.evaluate(() => { const e = document.querySelector('#liveBreak'); if (e) e.scrollIntoView({ block: 'center' }); }); await page.screenshot({ path: `${out}/v12e-vlucht.png` });
  await page.click('#liveFast').catch(() => {}); await page.waitForFunction(() => document.querySelector('.bb-r.drop'), { timeout: 60000 }).catch(() => {}); await page.evaluate(() => { const e = document.querySelector('#liveBreak'); if (e) e.scrollIntoView({ block: 'center' }); }); await page.screenshot({ path: `${out}/v12f-vlucht-gelost.png` });
  await page.evaluate(() => stopLive()); await page.evaluate(() => openComp(ONLINE.compId, true)); await wait(800);
  if (await page.$('#liveSkip')) await page.click('#liveSkip');
  await shot('v13-uitslag', true);
  await page.click('[data-tab="stand"]'); await shot('v14-klassementen'); await page.evaluate(() => { const e = document.getElementById('tempoCard'); if (e) e.scrollIntoView({ block: 'start' }); }); await wait(300); await page.screenshot({ path: `${out}/v14t-tempo.png` }); console.log('tempokaart:', await page.$('#tempoCard') ? 'ja' : 'NEE'); await page.evaluate(() => { const e = document.querySelector('.gcfull'); if (e) e.closest('.card').scrollIntoView({ block: 'start' }); }); await wait(300); await page.screenshot({ path: `${out}/v14b-algemeen.png` }); await page.evaluate(() => { const b = document.querySelector('[data-gcmine="1"]'); if (b) b.click(); }); await wait(300); await page.evaluate(() => { const e = document.querySelector('.gcfull'); if (e) e.closest('.card').scrollIntoView({ block: 'start' }); }); await page.screenshot({ path: `${out}/v14c-algemeen-mijn.png` }); await page.evaluate(() => { window.scrollTo(0, 0); const t = document.querySelector('tr[data-team]'); if (t) t.click(); }); await wait(500); await page.screenshot({ path: `${out}/v14d-ploeg.png` }); await page.evaluate(() => { const b = document.querySelector('.dlg [data-a="1"]'); if (b) b.click(); }); await wait(300);
  // rit 2: een vrijbuiter maken en zijn reactielijst openen
  await page.evaluate(() => { TAB = 'plan'; renderStagePlan(); window.scrollTo(0, 0); }); await shot('v18-plan-rit2');
  const rid = await page.evaluate(() => { const r = [...document.querySelectorAll('.rr[data-rr]')][2]; r.querySelector('.rr-head').click(); return +r.dataset.rr; });
  await wait(500);
  if (await page.$(`[data-setrole="${rid}:vrij"]`)) { await page.click(`[data-setrole="${rid}:vrij"]`); await wait(400); await page.evaluate(id => document.querySelector(`[data-rr="${id}"]`).scrollIntoView({ block: 'center' }), rid); await shot('v19-vrijbuiter'); }
  // bergrit voorproeven: aanvalspunten met de inschatting van de assistent
  for (const [ty, nm] of [['M', 'v20-aanvalspunten-berg'], ['H', 'v21-aanvalspunten-heuvel']]) {
    const ok = await page.evaluate(ty => { const st = G.course.find(c => FAM[c.type] === ty); if (!st) return false; window.__up = window.__up || upcomingStage; upcomingStage = g => ({ stage: st, no: 9, restBefore: false }); PLAN = null; TAB = 'plan'; renderStagePlan();
      const rows = [...document.querySelectorAll('.rr[data-rr]')]; const r = rows.find(x => /Kopman|Vrijbuiter|Sprint voor/.test(x.querySelector('.rr-head').textContent)) || rows[0]; if (!r.querySelector('.rr-edit')) r.querySelector('.rr-head').click(); return +r.dataset.rr; }, ty);
    if (ok) { await wait(500); await page.evaluate(id => { const b = document.querySelector(`[data-setrole="${id}:kopman"]`); if (b && !b.classList.contains('on')) b.click(); }, ok); await wait(400); const info = await page.evaluate(id => { const el = document.querySelector('.atkseg'); if (el) { el.scrollIntoView({ block: 'center' }); return 'ok'; } const r = document.querySelector(`[data-rr="${id}"]`); return (r ? r.textContent : 'geen rij').slice(0, 300); }, ok); console.log(nm, info); await shot(nm); }
  }
  { const id = await page.evaluate(() => { const r = document.querySelector('.rr[data-rr] .rr-edit'); return r ? +r.closest('.rr').dataset.rr : null; });
    if (id) { await page.evaluate(id => { const b = document.querySelector(`[data-setrole="${id}:vlucht"]`); if (b) b.click(); }, id); await wait(500); await page.evaluate(() => { const e = document.querySelector('[data-miss]'); if (e) e.scrollIntoView({ block: 'center' }); }); await shot('v22-vlucht-terugval'); } }
  await page.evaluate(() => { const st = G.course.find(c => FAM[c.type] === 'H') || G.course[G.ci]; window.__up = window.__up || upcomingStage; upcomingStage = g => ({ stage: st, no: 10, restBefore: true }); PLAN = null; TAB = 'plan'; renderStagePlan(); window.scrollTo(0, 0); });
  await wait(400); await shot('v23-rustdag');
  await page.evaluate(() => { if (window.__up) upcomingStage = window.__up; PLAN = null; renderStagePlan(); });
  if (await page.$('[data-ropen]')) { await page.click('[data-ropen]'); await shot('v06-reactielijst'); await page.click('#sheetDone'); }
  // gsm
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.waitForSelector('.racebar'); await wait(800);
  await page.evaluate(() => { TAB = 'plan'; renderStagePlan(); window.scrollTo(0, 0); }); await shot('v15-gsm-plan');
  await page.evaluate(() => { document.querySelector('.rr-head').click(); }); await wait(500);
  await page.evaluate(() => document.querySelector('.rr.open').scrollIntoView()); await shot('v16-gsm-renner');
  await page.evaluate(() => { TAB = 'res'; renderStagePlan(); window.scrollTo(0, 0); }); await shot('v17-gsm-uitslag');
  console.log('concept:', saved, '| knop na indienen:', label.trim(), '| terug bezig:', back, '| fouten:', errors.length ? errors : 'geen');
  stop = true; await browser.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });

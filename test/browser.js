// Browsertest: Jarne speelt in Chrome; Bart en Pieter spelen via de API. Start eerst: PORT=3123 node test/dev-server.js
const puppeteer = require('puppeteer-core');
const BASE = 'http://localhost:3123';
const call = async (u, a, input = {}, method = 'POST') => {
  const r = await fetch(BASE + '/api/game?a=' + a + (method === 'GET' ? '&' + new URLSearchParams(input) : ''), { method, headers: { 'Content-Type': 'application/json', 'x-test-user': u }, body: method === 'GET' ? undefined : JSON.stringify(input) });
  const j = await r.json(); if (!r.ok) throw new Error(a + ': ' + j.error); return j;
};
const simplePlan = team => ({ roles: Object.fromEntries(team.riders.filter(r => !r.out).map((r, i, a) => [r.id, { role: i === 0 ? 'kopman' : 'knecht', protect: i === 0 ? null : a[0].id, pos: i }])), gels: [], work: 'auto' });
const shots = process.argv[2] || '/tmp';

(async () => {
  // Jarne maakt de competitie (via de API, zelfde gebruiker als in de browser), de anderen doen mee
  const { id, code } = await call('jarne', 'create', { name: 'Tour van de vrienden', teamName: 'Jarne Racing', color: '#ffd400', color2: '#111111', settings: { tempo: { mode: 'ready', maxHours: 48 }, pickMinutes: 60 } });
  await call('bart', 'join', { code, teamName: 'Bart Cycling', color: '#c8102e', color2: '#ffffff' });
  await call('pieter', 'join', { code, teamName: 'Pieter Pro Team' });
  // bots: Bart en Pieter kiezen en dienen in zodra ze aan de beurt zijn
  let stop = false;
  const bot = async u => { while (!stop) { try { const s = await call(u, 'state', { id }, 'GET'); if (s.comp.status === 'draft' && s.game.waiting.includes(s.myTeam)) await call(u, 'pick', { id, riderId: s.game.draft.set[0].id }); if (s.comp.status === 'tour' && !s.myReady) await call(u, 'plan', { id, stageNo: s.comp.stage_no + 1, plan: simplePlan(s.game.teams[s.myTeam]), ready: true }); if (s.comp.status === 'done') return; } catch (e) { } await new Promise(r => setTimeout(r, 400)); } };
  const bots = [bot('bart'), bot('pieter')];

  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage(); await page.setRequestInterception(true); page.on('request', q => q.url().startsWith('http://localhost') ? q.continue() : q.abort());
  // externe lettertypes en CDN overslaan in de test
 
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(BASE + '/');
  await page.evaluate(() => localStorage.setItem('wm-test-user', 'jarne'));
  await page.goto(BASE + '/?t=1#/c/' + id);
  await page.waitForSelector('#btnStart', { timeout: 90000 });
  await page.screenshot({ path: shots + '/o1-lobby.png' });
  await page.click('#btnStart'); await page.waitForSelector('.dlg [data-a="1"]'); await page.click('.dlg [data-a="1"]');
  // draft
  let picks = 0;
  for (let k = 0; k < 400; k++) {
    await new Promise(r => setTimeout(r, 300));
    const st = await page.evaluate(() => ONLINE.state && { status: ONLINE.state.comp.status, mine: ONLINE.state.game && (ONLINE.state.game.waiting || []).includes(ONLINE.state.myTeam) });
    if (!st) continue;
    if (st.status !== 'draft') break;
    if (st.mine) { if (picks === 2) await page.screenshot({ path: shots + '/o2-draft.png' }); if (!(await page.evaluate(() => { const e = document.querySelector('[data-pick]:not(.locked)'); if (e) e.click(); return !!e; }))) { await page.evaluate(() => openComp(ONLINE.compId, true)); continue; } await page.waitForSelector('.dlg [data-a="1"]'); if (picks === 2 && typeof shot === 'function') await shot('v03b-kiezen'); await page.click('.dlg [data-a="1"]'); picks++; await new Promise(r => setTimeout(r, 600)); }
    else await page.evaluate(() => openComp(ONLINE.compId, true));
  }
  console.log('draft klaar, eigen picks:', picks);
  // ronde: elke rit plan indienen
  let rides = 0, last = -1;
  for (let k = 0; k < 600 && rides < 21; k++) {
    await new Promise(r => setTimeout(r, 300));
    const st = await page.evaluate(() => ONLINE.state && { status: ONLINE.state.comp.status, no: ONLINE.state.comp.stage_no, ready: ONLINE.state.myReady });
    if (!st) continue;
    if (st.status === 'done') break;
    if (st.no !== last && !st.ready) {
      last = st.no;
      if (st.no === 3) { await page.screenshot({ path: shots + '/o3-uitslag.png' }); await page.click('[data-tab="plan"]'); await page.screenshot({ path: shots + '/o4-plan.png' }); await page.click('[data-tab="stand"]'); await page.screenshot({ path: shots + '/o7-klassement.png' }); await page.click('[data-tab="plan"]'); }
      await page.evaluate(() => { if (TAB !== 'plan') $('btnReady').click(); }); await new Promise(r => setTimeout(r, 300)); await page.click('#btnReady'); rides++;
    } else await page.evaluate(() => openComp(ONLINE.compId, true));
  }
  await new Promise(r => setTimeout(r, 1500));
  await page.evaluate(() => openComp(ONLINE.compId, true));
  await new Promise(r => setTimeout(r, 1500));
  const end = await page.evaluate(() => ({ status: ONLINE.state.comp.status, txt: document.querySelector('main').innerText.slice(0, 200) }));
  await page.screenshot({ path: shots + '/o5-einde.png' });
  if (await page.$('#liveSkip')) { await page.click('#liveSkip'); await new Promise(r => setTimeout(r, 900)); await page.screenshot({ path: shots + '/o5b-eindstand.png', fullPage: true }); }
  await page.setViewport({ width: 390, height: 844, isMobile: true });
  await page.evaluate(() => { TAB = 'stand'; render(); });
  await page.screenshot({ path: shots + '/o6-gsm.png' });
  stop = true; await Promise.all(bots);
  console.log('ingediend:', rides, '| status:', end.status, '| fouten:', errors.length ? errors : 'geen');
  console.log(end.txt.replace(/\n/g, ' | '));
  await browser.close();
})().catch(e => { console.error('FOUT', e); process.exit(1); });

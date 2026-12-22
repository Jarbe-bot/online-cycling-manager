// gsm-screenshots van een lopende ronde (dev-server moet draaien op 3123)
const puppeteer = require('puppeteer-core');
const BASE = 'http://localhost:3123';
const call = async (u, a, input = {}, method = 'POST') => { const r = await fetch(BASE + '/api/game?a=' + a + (method === 'GET' ? '&' + new URLSearchParams(input) : ''), { method, headers: { 'Content-Type': 'application/json', 'x-test-user': u }, body: method === 'GET' ? undefined : JSON.stringify(input) }); const j = await r.json(); if (!r.ok) throw new Error(a + ': ' + j.error); return j; };
const plan = t => ({ roles: Object.fromEntries(t.riders.filter(r => !r.out).map((r, i, a) => [r.id, { role: i === 0 ? 'kopman' : 'knecht', protect: i === 0 ? null : a[0].id, pos: i }])), gels: [], work: 'auto' });
(async () => {
  const { id, code } = await call('anna', 'create', { name: 'Gsm-test', teamName: 'Anna Velo', settings: { tempo: { mode: 'ready', maxHours: 48 } } });
  await call('tom', 'join', { code, teamName: 'Tom Team' });
  await call('anna', 'start', { id });
  for (let k = 0; k < 200; k++) { let s = await call('anna', 'state', { id }, 'GET'); if (s.comp.status !== 'draft') break; for (const u of ['anna', 'tom']) { s = await call(u, 'state', { id }, 'GET'); if (s.comp.status === 'draft' && s.game.waiting.includes(s.myTeam)) await call(u, 'pick', { id, riderId: s.game.draft.set[0].id }); } }
  for (let st = 1; st <= 5; st++) for (const u of ['anna', 'tom']) { const s = await call(u, 'state', { id }, 'GET'); await call(u, 'plan', { id, stageNo: st, plan: plan(s.game.teams[s.myTeam]), ready: u === 'anna' || st < 5 }); }
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setRequestInterception(true); p.on('request', q => q.url().startsWith('http://localhost') ? q.continue() : q.abort());
  // externe lettertypes en CDN overslaan in de test
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(BASE + '/'); await p.evaluate(() => localStorage.setItem('wm-test-user', 'tom'));
  await p.goto(BASE + '/?t=1#/c/' + id); await new Promise(r => setTimeout(r, 4000)); await p.waitForSelector('.tabs', { timeout: 120000 }); await new Promise(r => setTimeout(r, 500));
  await p.screenshot({ path: '/home/claude/shots/m1.png' });
  await p.evaluate(() => document.querySelector('[data-tab="plan"]').click()); await new Promise(r => setTimeout(r, 300)); await p.screenshot({ path: '/home/claude/shots/m2.png' });
  await p.evaluate(() => document.querySelector('[data-tab="stand"]').click()); await new Promise(r => setTimeout(r, 300)); await p.screenshot({ path: '/home/claude/shots/m3.png' });
  console.log('fouten:', errs.length ? errs : 'geen'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });

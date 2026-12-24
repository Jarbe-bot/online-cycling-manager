// Speeltempo: vaste uren wachten standaard op het uur; de maker kan het tijdens het spel aanpassen.
const assert = require('assert');
const { handle } = require('../lib/api');
const A = { id: 'u-jarne' }, B = { id: 'u-bart' };
let now = new Date('2026-12-22T10:00:00Z');
const at = (u, a, i) => handle(a, i, u, now);
const simplePlan = team => { const roles = {}; team.riders.filter(r => !r.out).forEach((r, i) => roles[r.id] = { role: i === 0 ? 'kopman' : 'knecht' }); return { roles, gels: [], work: 'auto' }; };
(async () => {
  const { id, code } = await at(A, 'create', { name: 'Tempotest', teamName: 'Jarne Racing', settings: { tempo: { mode: 'daily', times: ['20:00'] }, pickMinutes: 30 } });
  await at(B, 'join', { code, teamName: 'Bart Cycling' });
  await at(A, 'start', { id });
  let s, g = 0;
  while (g++ < 300) { s = await at(A, 'state', { id }); if (s.comp.status !== 'draft') break; now = new Date(new Date(s.comp.deadline).getTime() + 1000); }
  assert.equal(s.comp.status, 'tour');
  assert.ok(!s.comp.settings.tempo.early, 'standaard: wachten op het vaste uur');
  const dl = s.comp.deadline; now = new Date(new Date(dl).getTime() - 3 * 3600e3);
  for (const u of [A, B]) { const st = await at(u, 'state', { id }); await at(u, 'plan', { id, stageNo: st.comp.stage_no + 1, plan: simplePlan(st.game.teams[st.myTeam]), ready: true }); }
  s = await at(A, 'state', { id });
  const before = s.comp.stage_no;
  assert.equal(s.comp.deadline, dl, 'iedereen klaar: de rit wacht op het uur');
  await assert.rejects(at(B, 'settings', { id, settings: { tempo: { mode: 'daily', times: ['20:00'], early: true } } }), /maker/);
  await at(A, 'settings', { id, settings: { tempo: { mode: 'daily', times: ['20:00'], early: true } } });
  s = await at(A, 'state', { id });
  assert.ok(s.comp.settings.tempo.early && s.comp.settings.pickMinutes === 30 && s.comp.settings.engine, 'tempo gewijzigd, de rest bewaard');
  assert.equal(s.comp.stage_no, before + 1, 'met vinkje rijdt de rit meteen');
  console.log('TEMPO OK | rit', s.comp.stage_no, 'gereden na wijziging; nieuwe deadline', s.comp.deadline);
})().catch(e => { console.log('FOUT', e); process.exit(1); });

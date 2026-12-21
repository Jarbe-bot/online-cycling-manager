// Volledige competitie met 3 spelers via de API-laag, met een geheugen-database en verschoven klok.
const assert = require('assert');
const { handle } = require('../lib/api');
const A = { id: 'u-jarne' }, B = { id: 'u-bart' }, C = { id: 'u-pieter' };
let now = new Date('2026-12-22T10:00:00Z');
const at = (u, a, i) => handle(a, i, u, now);

(async () => {
  const { id, code } = await at(A, 'create', { name: 'Testronde', teamName: 'Jarne Racing', settings: { tempo: { mode: 'daily', time: '20:00' }, pickMinutes: 30 } });
  await at(B, 'join', { code, teamName: 'Bart Cycling' });
  await at(C, 'join', { code: code.toLowerCase(), teamName: 'Team Pieter' });
  let s = await at(A, 'state', { id });
  assert.equal(s.comp.status, 'lobby'); assert.equal(s.players.length, 3); assert.ok(s.course.length > 20);
  await assert.rejects(at(B, 'start', { id }), /maker/);
  await at(A, 'start', { id });

  // draft: A en B kiezen zelf, C laat de tijd verlopen
  let guard = 0, autos = 0;
  while (guard++ < 200) {
    s = await at(A, 'state', { id });
    if (s.comp.status !== 'draft') break;
    const turn = s.game.turn, who = s.players.find(p => p.team === turn);
    const u = who.name === 'Jarne Racing' ? A : who.name === 'Bart Cycling' ? B : null;
    if (u) {
      const other = u === A ? B : A;
      await assert.rejects(at(other, 'pick', { id, riderId: s.game.draft.band[0].id }), /beurt/);
      await at(u, 'pick', { id, riderId: s.game.draft.band[s.game.draft.band.length - 1].id });
    } else { now = new Date(now.getTime() + 31 * 60000); autos++; }
  }
  assert.equal(s.comp.status, 'tour');
  const mine = s.game.teams[s.myTeam];
  assert.equal(mine.riders.length, 8); assert.equal(mine.name, 'Jarne Racing');
  console.log('draft klaar; automatische picks voor Pieter:', autos, '| deadline eerste rit (UTC):', s.comp.deadline);

  // rit 1: iedereen klaar → meteen gereden
  const simplePlan = team => ({ roles: Object.fromEntries(team.riders.map((r, i) => [r.id, { role: i === 0 ? 'kopman' : 'knecht', protect: i === 0 ? null : team.riders[0].id, pos: i }])), gels: [], work: 'auto' });
  for (const u of [A, B, C]) { const st = await at(u, 'state', { id }); await at(u, 'plan', { id, stageNo: 1, plan: simplePlan(st.game.teams[st.myTeam]), ready: true }); }
  s = await at(A, 'state', { id });
  assert.equal(s.comp.stage_no, 1, 'rit 1 moet gereden zijn zodra iedereen klaar is');
  const log = s.game.stages.filter(x => !x.rest).pop();
  assert.ok(log.story.length > 0);
  // plannen van anderen voor de volgende rit zijn niet zichtbaar
  await at(B, 'plan', { id, stageNo: 2, plan: { roles: {}, gels: [], work: 'let' }, ready: false });
  s = await at(A, 'state', { id });
  assert.equal(s.myPlan, null); assert.ok(!JSON.stringify(s).includes('"work":"let"'), 'plan van B lekt');
  assert.equal(s.players.find(p => p.name === 'Bart Cycling').hasPlan, true);
  // de rest: wachten tot de deadline (20:00 Brussel = 19:00 UTC in de winter)
  const d1 = new Date(s.comp.deadline);
  assert.equal(d1.getUTCHours(), 19);
  for (let k = 0; k < 40 && s.comp.status === 'tour'; k++) { now = new Date(new Date(s.comp.deadline).getTime() + 1000); s = await at(C, 'state', { id }); }
  assert.equal(s.comp.status, 'done');
  const t = s.game.teams.filter(x => x.human).map(x => `${x.name}: ${x.total}`);
  console.log('ronde klaar na', s.comp.stage_no, 'ritten |', t.join(', '));
  console.log('snapshot', Math.round(JSON.stringify(s).length / 1024), 'KB');
  console.log('ALLES OK');
})().catch(e => { console.error('FOUT', e); process.exit(1); });

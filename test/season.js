// Seizoenen: na de ronde een volgend seizoen starten, historiek en eeuwig klassement.
const assert = require('assert');
const { handle } = require('../lib/api');
const A = { id: 'u-jarne' }, B = { id: 'u-bart' };
let now = new Date('2026-12-22T10:00:00Z');
const at = (u, a, i) => handle(a, i, u, now);

async function playSeason(id) {
  let s;
  for (let g = 0; g < 400; g++) { s = await at(A, 'state', { id }); if (s.comp.status === 'done') break; now = new Date(new Date(s.comp.deadline).getTime() + 1000); }
  assert.equal(s.comp.status, 'done');
  return s;
}

(async () => {
  const { id, code } = await at(A, 'create', { name: 'Dagronde', teamName: 'Jarbe Cycling', color: '#ff5d8f', settings: { tempo: { mode: 'daily', times: ['20:00'] }, pickMinutes: 30 } });
  await at(B, 'join', { code, teamName: 'Froytoys', color: '#2a6bff' });
  await at(B, 'history', { id }); // ook vóór de start: één seizoen, nog bezig
  await assert.rejects(at(A, 'nextSeason', { id }), /niet afgelopen/);
  await at(A, 'start', { id });
  await playSeason(id);
  await assert.rejects(at(B, 'nextSeason', { id }), /maker/);

  const n1 = await at(A, 'nextSeason', { id });
  const again = await at(A, 'nextSeason', { id });
  assert.equal(again.id, n1.id, 'nooit twee volgende seizoenen');
  let s2 = await at(B, 'state', { id: n1.id });
  assert.equal(s2.comp.status, 'lobby');
  assert.equal(s2.comp.settings.series.season, 2);
  assert.equal(s2.comp.settings.series.id, id);
  assert.equal(s2.comp.settings.tempo.times[0], '20:00');
  assert.deepEqual(s2.players.map(p => p.name).sort(), ['Froytoys', 'Jarbe Cycling']);
  // instellingen wijzigen behoudt de koppeling
  await at(A, 'settings', { id: n1.id, settings: { tempo: { mode: 'daily', times: ['21:00'] }, pickMinutes: 20 } });
  s2 = await at(A, 'state', { id: n1.id });
  assert.equal(s2.comp.settings.series.season, 2); assert.equal(s2.comp.settings.prev, id);

  let h = await at(A, 'history', { id: n1.id });
  assert.equal(h.seasons.length, 2); assert.equal(h.seasons[0].status, 'done'); assert.equal(h.seasons[1].status, 'lobby');
  assert.equal(h.ranking.length, 2);
  const sum1 = h.seasons[0];
  assert.ok(sum1.jerseys.gc && sum1.jerseys.green && sum1.jerseys.kom && sum1.stages.length === 21);
  assert.deepEqual(h.ranking.map(r => r.rankPts).sort((a, b) => b - a), [10, 6]);

  // verbergen en verwijderen
  await at(B, 'hide', { id });
  let mine = await at(B, 'mine', {}); assert.ok(mine.find(c => c.id === id).hidden, 'verborgen voor B');
  assert.ok(!(await at(A, 'mine', {})).find(c => c.id === id).hidden, 'niet verborgen voor A');
  await at(B, 'hide', { id, hidden: false }); mine = await at(B, 'mine', {}); assert.ok(!mine.find(c => c.id === id).hidden, 'terug zichtbaar');
  await assert.rejects(at(A, 'remove', { id }), /historiek/);
  mine = await at(B, 'mine', {}); assert.ok(mine.find(c => c.id === id).superseded && !mine.find(c => c.id === n1.id).superseded, 'seizoen 1 valt weg uit de lijst zodra seizoen 2 bestaat');
  await at(A, 'start', { id: n1.id });
  await playSeason(n1.id);
  h = await at(B, 'history', { id });
  assert.equal(h.seasons.length, 2); assert.ok(h.seasons.every(x => x.status === 'done'));
  assert.equal(h.ranking.reduce((a, r) => a + r.rankPts, 0), 32);
  assert.equal(h.ranking.reduce((a, r) => a + r.seasons, 0), 4);
  const t = h.ranking.map(r => `${r.teamName}: ${r.rankPts} rangpunten, ${r.titles} titels, ${r.points} punten, ${r.stageWins} ritzeges`);
  console.log(t.join(' | '));
  console.log('seizoen 1 geel', h.seasons[0].jerseys.gc.name, '| seizoen 2 geel', h.seasons[1].jerseys.gc.name);
  console.log('SEIZOENEN OK');
})().catch(e => { console.log('FOUT', e); process.exit(1); });

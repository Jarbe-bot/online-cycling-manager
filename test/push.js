// Pushmeldingen testen met de geheugen-database: wie krijgt welke melding, en nooit twee keer dezelfde.
const assert = require('assert'), crypto = require('crypto');
const { handle } = require('../lib/api');
const { getStore } = require('../lib/store');
const config = require('../api/config');
const A = { id: 'u-jarne' }, B = { id: 'u-bart' }, C = { id: 'u-pieter' };
let now = new Date('2026-12-22T10:00:00Z');
const at = (u, a, i) => handle(a, i, u, now);
// een nep-toestel met echte sleutels, zodat de versleuteling echt getest wordt
const fakeSub = name => { const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys(); return { endpoint: 'https://push.example.com/' + name, keys: { p256dh: ecdh.getPublicKey('base64url'), auth: crypto.randomBytes(16).toString('base64url') } }; };
const log = () => getStore().pushLog;
const got = (u, re) => log().filter(m => m.user === u.id && re.test(m.title + ' ' + m.body));
const simplePlan = team => ({ roles: Object.fromEntries(team.riders.map((r, i) => [r.id, { role: i === 0 ? 'kopman' : 'knecht', protect: i === 0 ? null : team.riders[0].id, pos: i }])), gels: [], work: 'auto' });

(async () => {
  // de publieke sleutel wordt één keer gemaakt en daarna altijd dezelfde
  const cfg = await new Promise(r => config({}, { setHeader() { }, status: () => ({ json: r }) }));
  const cfg2 = await new Promise(r => config({}, { setHeader() { }, status: () => ({ json: r }) }));
  assert.ok(cfg.push && cfg.push.length > 60 && cfg.push === cfg2.push, 'publieke sleutel');

  const { id, code } = await at(A, 'create', { name: 'Pushronde', teamName: 'Jarne Racing', settings: { tempo: { mode: 'daily', early: true, times: ['20:00'] }, pickMinutes: 60 } });
  await at(B, 'join', { code, teamName: 'Bart Cycling' });
  await at(C, 'join', { code, teamName: 'Team Pieter' });
  await at(A, 'pushSub', { sub: fakeSub('jarne') });
  await at(B, 'pushSub', { sub: fakeSub('bart') });
  await assert.rejects(at(C, 'pushSub', { sub: { endpoint: 'http://slecht' } }), /Ongeldig/);
  assert.equal((await at(A, 'pushTest', {})).sent, 1);

  await at(A, 'start', { id });
  // draft: A en B kiezen, C laat de tijd verlopen; bij elke beurt van A of B hoort precies één melding
  let s, turns = { [A.id]: 0, [B.id]: 0 }, remindSeen = false;
  for (let k = 0; k < 300; k++) {
    s = await at(A, 'state', { id });
    if (s.comp.status !== 'draft') break;
    // elke ronde: één melding voor Jarne en Bart; Bart krijgt in de eerste ronde ook de herinnering
    turns[A.id]++; turns[B.id]++;
    if (!remindSeen) { now = new Date(new Date(s.comp.deadline).getTime() - 10 * 60000); await at(A, 'tick', {}); remindSeen = got(B, /Nog even/).length === 1; }
    for (const u of [A, B]) { const su = await at(u, 'state', { id }); if (su.comp.status === 'draft' && su.game.waiting.includes(su.myTeam)) await at(u, 'pick', { id, riderId: su.game.draft.set[0].id }); }
    const s2 = await at(A, 'state', { id }); if (s2.comp.status === 'draft' && s2.game.draft.round === s.game.draft.round) { now = new Date(new Date(s2.comp.deadline).getTime() + 60000); await at(A, 'tick', {}); }
  }
  assert.equal(s.comp.status, 'tour');
  assert.equal(got(A, /^Nieuwe draftronde /).length, turns[A.id], 'een beurtmelding per beurt voor Jarne');
  assert.equal(got(B, /^Nieuwe draftronde /).length, turns[B.id], 'een beurtmelding per beurt voor Bart');
  assert.ok(remindSeen, 'herinnering vlak voor het einde van een pick');
  assert.equal(got(C, /./).length, 0, 'Pieter heeft geen toestel en krijgt niets');
  assert.equal(got(A, /draft is klaar/).length, 1);

  // rit 1: herinnering een uur voor de deadline, dan "iedereen wacht op jou", dan de uitslag
  assert.ok(new Date(s.comp.deadline) - now >= 30 * 60000, 'minstens een halfuur voor de eerste rit');
  now = new Date(new Date(s.comp.deadline).getTime() - 40 * 60000);
  await at(A, 'tick', {}); await at(A, 'tick', {});
  assert.equal(got(A, /Nog \d+ minuten voor etappe 1/).length, 1, 'herinnering, maar één keer');
  for (const u of [B, C]) { const st = await at(u, 'state', { id }); await at(u, 'plan', { id, stageNo: 1, plan: simplePlan(st.game.teams[st.myTeam]), ready: true }); }
  assert.equal(got(A, /Iedereen wacht op jou/).length, 1);
  assert.equal(got(B, /Iedereen wacht/).length, 0);
  const st = await at(A, 'state', { id }); await at(A, 'plan', { id, stageNo: 1, plan: simplePlan(st.game.teams[st.myTeam]), ready: true });
  const ride = got(A, /^Etappe 1 is gereden/);
  assert.equal(ride.length, 1, 'uitslag van rit 1');
  assert.equal(got(B, /^Etappe 1 is gereden/).length, 1);
  console.log('voorbeeld:', ride[0].title, '|', ride[0].body);

  // rit 2: niemand dient in, de klok rijdt de rit op de deadline
  s = await at(A, 'state', { id });
  now = new Date(new Date(s.comp.deadline).getTime() + 2 * 60000);
  await at(A, 'tick', {}); await at(A, 'tick', {});
  assert.equal(got(B, /^Etappe 2 is gereden/).length, 1, 'rit 2 gereden door de klok, één melding');

  // afmelden: daarna niets meer
  await at(B, 'pushUnsub', { endpoint: 'https://push.example.com/bart' });
  const before = got(B, /./).length;
  s = await at(A, 'state', { id }); now = new Date(new Date(s.comp.deadline).getTime() + 60000); await at(A, 'tick', {});
  assert.equal(got(B, /./).length, before, 'afgemeld toestel krijgt niets');
  assert.equal(got(A, /^Etappe 3 is gereden/).length, 1);
  console.log('meldingen in totaal:', log().length, '| PUSH OK');
})().catch(e => { console.error('FOUT', e); process.exit(1); });

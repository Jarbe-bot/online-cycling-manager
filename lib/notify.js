// Pushmeldingen: jij bent aan de beurt, de rit is gereden, herinneringen voor de deadline.
// Elke melding gaat maar één keer weg: de sleutel (bv. "ride:5") wordt per competitie bewaard in de tabel notices.
const ZONE = 'Europe/Brussels';
const when = d => new Date(d).toLocaleString('nl-BE', { timeZone: ZONE, weekday: 'short', hour: '2-digit', minute: '2-digit' });
const url = comp => '/#/c/' + comp.id;

// de sleutels om meldingen te ondertekenen (VAPID): uit de omgeving, of eenmalig gemaakt en bewaard in de database
let VAPID = null;
async function vapid(store) {
  if (VAPID) return VAPID;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) return (VAPID = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY });
  let k = await store.getKV('vapid');
  if (!k) { await store.setKV('vapid', require('web-push').generateVAPIDKeys()); k = await store.getKV('vapid'); } // bij een gelijktijdige poging wint de eerste
  return (VAPID = k);
}

// één bericht naar alle toestellen van deze gebruikers
async function push(store, userIds, payload) {
  if (!userIds.length) return 0;
  const subs = await store.subsFor(userIds);
  if (!subs.length) return 0;
  const k = await vapid(store), wp = require('web-push');
  const opts = { vapidDetails: { subject: process.env.VAPID_SUBJECT || 'mailto:meldingen@wielermanager.app', publicKey: k.publicKey, privateKey: k.privateKey }, TTL: 6 * 3600, urgency: 'high' };
  let n = 0;
  await Promise.all(subs.map(async s => {
    try {
      if (store.pushLog) { wp.generateRequestDetails(s.sub, JSON.stringify(payload), opts); store.pushLog.push({ user: s.user_id, ...payload }); } // test: versleutelen, niet versturen
      else await wp.sendNotification(s.sub, JSON.stringify(payload), opts);
      n++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await store.deleteSub(s.endpoint); // toestel bestaat niet meer
      else console.error('push mislukt', e.statusCode || '', e.body || e.message);
    }
  }));
  return n;
}
async function once(store, comp, key, fn) { if (await store.markSent(comp.id, key)) await fn(); }

// wanneer vertrekt de volgende rit: een vast uur alleen als de rit echt op dat uur vertrekt, anders zodra iedereen klaar is (met de deadline als uiterste moment)
function departs(comp) {
  const t = (comp.settings || {}).tempo || {};
  if (!comp.deadline) return 'zodra iedereen klaar is';
  if (require('./game.js').waitsForHour(comp)) return when(comp.deadline);
  return `zodra iedereen klaar is, uiterlijk ${when(comp.deadline)}`;
}
// de rit is gereden: een melding zonder spoilers (geen winnaar, geen plaatsen of punten), zodat je de koers zelf kunt bekijken
function rideMessage(comp, g, m, no) {
  const E = g.E, log = g.stages.find(s => !s.rest && s.no === no);
  if (!log) return null;
  if (g.phase === 'done') return { title: 'De slotrit is gereden', body: 'Bekijk de laatste etappe en ontdek wie de ronde wint.', url: url(comp), tag: 'wm-' + comp.id };
  const up = E.upcomingStage(g);
  const next = up ? ` Etappe ${up.no} (${E.SUB_NAME[up.stage.type].toLowerCase()}) vertrekt ${departs(comp)}.` : '';
  return { title: `Etappe ${no} is gereden`, body: 'Bekijk de koers en zie hoe jouw renners het deden.' + next, url: url(comp), tag: 'wm-' + comp.id };
}

// events: wat er net gebeurde in advance() ({ kind: 'ride', stage, g, comp } of { kind: 'tourStart', comp })
async function afterAdvance(store, compId, events, now = new Date()) {
  try {
    const comp = await store.getComp(compId); if (!comp) return;
    const members = (await store.members(compId)).filter(m => m.team_idx != null);
    for (const ev of events) {
      if (ev.kind === 'ride') {
        await once(store, comp, 'ride:' + ev.stage, async () => {
          for (const m of members) { const msg = rideMessage(comp, ev.g, m, ev.stage); if (msg) await push(store, [m.user_id], msg); }
        });
      }
      if (ev.kind === 'tourStart') await once(store, comp, 'tourStart', () => push(store, members.map(m => m.user_id), { title: 'De draft is klaar', body: `Je ploeg staat. Etappe 1 vertrekt ${departs(comp)}: stippel je plan uit.`, url: url(comp), tag: 'wm-' + comp.id }));
    }
  } catch (e) { console.error('meldingen', e.message); } // een melding mag het spel nooit tegenhouden
}

// wie is er aan de beurt in de draft (na elke pick), en herinneringen voor wie nog niet klaar is
async function check(store, comp, { members, picks, plans, turns = [] }, now = new Date()) {
  try {
    const humans = members.filter(m => m.team_idx != null);
    const left = comp.deadline ? new Date(comp.deadline) - now : null;
    if (comp.status === 'draft') for (const tn of turns) {
      const m = humans.find(x => x.team_idx === tn.team), seq = tn.key;
      if (m) {
        await once(store, comp, 'turn:' + seq, () => push(store, [m.user_id], { title: tn.sets ? 'Nieuwe draftronde' : 'Jij bent aan de beurt', body: `Kies je renner in de draft van ${comp.name}${comp.deadline ? ', uiterlijk ' + when(comp.deadline) : ''}.`, url: url(comp), tag: 'wm-' + comp.id }));
        const mins = (comp.settings && comp.settings.pickMinutes) || 120;
        if (left != null && left > 0 && left <= Math.min(15, mins / 4) * 60000) await once(store, comp, 'pickRemind:' + seq, () => push(store, [m.user_id], { title: 'Nog even en je assistent kiest', body: `Je hebt nog ${Math.ceil(left / 60000)} minuten om je renner te kiezen.`, url: url(comp), tag: 'wm-' + comp.id }));
      }
    }
    if (comp.status === 'tour') {
      const next = (comp.stage_no || 0) + 1;
      const ready = m => plans.some(p => p.stage_no === next && p.team_idx === m.team_idx && p.ready);
      const open = humans.filter(m => !ready(m));
      // een uur voor de deadline: wie nog niet ingediend heeft
      if (left != null && left > 0 && left <= 60 * 60000)
        for (const m of open) await once(store, comp, `remind:${next}:${m.team_idx}`, () => push(store, [m.user_id], { title: `Nog ${Math.ceil(left / 60000)} minuten voor etappe ${next}`, body: 'Je plan is nog niet ingediend. Anders rijdt je assistent.', url: url(comp), tag: 'wm-' + comp.id }));
      // iedereen is klaar, behalve jij
      if (humans.length > 1 && open.length === 1 && !require('./game.js').waitsForHour(comp))
        await once(store, comp, `last:${next}:${open[0].team_idx}`, () => push(store, [open[0].user_id], { title: 'Iedereen wacht op jou', body: `De andere ploegen zijn klaar voor etappe ${next}. Dien je plan in en de rit vertrekt meteen.`, url: url(comp), tag: 'wm-' + comp.id }));
    }
  } catch (e) { console.error('meldingen', e.message); }
}

module.exports = { vapid, push, afterAdvance, check, rideMessage };

let LIVE = { timer: null, seen: {} };
const liveKey = s => (typeof ONLINE !== 'undefined' && ONLINE.compId ? ONLINE.compId : 'local' + (G.cfg && G.course ? G.course.length : '')) + ':' + s.no;
function liveSeen(s) { try { return LIVE.seen[liveKey(s)] || localStorage.getItem('wm-live-' + liveKey(s)) === '1'; } catch (e) { return LIVE.seen[liveKey(s)]; } }
function markLiveSeen(s) { LIVE.seen[liveKey(s)] = true; try { localStorage.setItem('wm-live-' + liveKey(s), '1'); } catch (e) { } }
function stopLive() { if (LIVE.timer) clearInterval(LIVE.timer); LIVE.timer = null; }
// tijdlijn: elk moment krijgt een plaats op het parcours (0 = start, 1 = finish)
function liveTimeline(s) {
  const km = (s.detail && s.detail.km) || 180, ev = [], nm = id => esc(G.byId[id] ? G.byId[id].name : '');
  const story = (s.story || []).slice();
  const at = t => { const x = t.t;
    if (/nerveuze dag|regen gereden/.test(x)) return 0.01;
    if (/ontsnapten|reed alleen weg/.test(x)) return 0.06;
    if (/sprong mee/.test(x)) return 0.08;
    if (/achter de vlucht|gat onder controle|werk aan de anderen|Niemand wilde/.test(x)) return 0.2;
    if (/maakten? de koers hard/.test(x)) return /eerste/.test(x) ? 0.35 : 0.7;
    if (/waaiers|vooraan in de wind/.test(x)) return 0.42;
    if (/zware koers|lang rustig|stevig doorgereden/.test(x)) return 0.55;
    if (/Pech voor|viel uit/.test(x)) return 0.3 + ((x.length * 7) % 45) / 100;
    if (/viel al aan op de eerste/.test(x)) return 0.6;
    if (/voorlaatste/.test(x)) return 0.8;
    if (/ingelopen/.test(x)) return 0.86;
    if (/sprong naar de kopgroep/.test(x)) return 0.5;
    if (/slotklim|laatste helling|in de finale|van ver/.test(x)) return 0.93;
    if (/laatste kilometers|vlak voor de sprint|reed in de finale weg/.test(x)) return 0.97;
    if (/bleef voor tot/.test(x)) return 0.96;
    if (/kopgroep van|sprint van een groep|zat niet bij de besten/.test(x)) return 0.985;
    if (/won de rit|neemt de leiding/.test(x)) return 1.01;
    return 0.5; };
  // geen spoilers: een aanval toont eerst alleen de aanval (tz); hoe het afliep, komt pas na de streep
  const OUTCOME = /won solo|sprintte om de zege|sprint van een groep|bleef voor tot aan de streep|zat niet bij de besten/;
  story.forEach(t => {
    const p = t.p != null ? t.p : at(t), fin = /won de rit|neemt de leiding/.test(t.t);
    if (t.tz) { ev.push({ p, html: esc(t.tz), me: t.me }); ev.push({ p: 1.005, html: esc(t.t), me: t.me, after: true }); }
    else if (OUTCOME.test(t.t)) ev.push({ p: 1.004, html: esc(t.t), me: t.me, after: true });
    else ev.push({ p, html: esc(t.t), me: t.me, fin });
  });
  (s.route || []).forEach(r => { if (r.finish || !r.ids.length) return; ev.push({ p: Math.min(0.98, r.km / km), html: `${r.kind === 'sprint' ? '🟢 Tussensprint' : '⛰ Bergprijs ' + (r.cat === 'HC' ? 'buiten categorie' : 'cat. ' + r.cat)} (km ${r.km}): ${r.ids.map(nm).join(', ')}`, me: r.ids.some(id => G.byId[id] && G.byId[id].teamIdx === G.human) }); });
  if (s.profile !== 'TT') ev.push({ p: 0.0, html: `Het startschot is gegeven: ${km} km te gaan.` });
  return ev.sort((a, b) => a.p - b.p);
}

// ---------- de rit live: afgespeeld als een tv-uitzending ----------
function liveIcon(t) {
  if (/Tussensprint/.test(t)) return ['S', 'spr'];
  if (/Bergprijs/.test(t)) return ['▲', 'kom'];
  if (/won de rit|is de snelste/.test(t)) return ['1', 'win'];
  if (/neemt de leiding/.test(t)) return ['★', 'gc'];
  if (/Pech|viel uit|valpartij|lek/.test(t)) return ['!', 'bad'];
  if (/waaiers|wind/.test(t)) return ['≋', ''];
  if (/ontsnapten|reed alleen weg|sprong mee|vlucht/.test(t)) return ['»', ''];
  if (/achter de vlucht|onder controle|werk|kopwerk/.test(t)) return ['≡', ''];
  if (/viel aan|aanval|sprint/.test(t)) return ['↗', ''];
  if (/richttijd|hot seat|evenaart/.test(t)) return ['⏱', ''];
  return ['•', ''];
}
function liveHtml(s) {
  const st = s.detail || { profile: [], km: 180, type: s.sub };
  const isTT = s.profile === 'TT';
  const GR = isTT ? null : groupsOf(s, st, st.km || 180);
  const groups = isTT ? '' : `<div class="grp vl hide" id="grpVl"><span>Kop</span><i></i></div>` + GR.show.map((x, k) => `<div class="grp ${x.cls} hide" id="grpG${k}" style="--lvl:${x.lvl}"><span>${esc(x.label)}</span><i></i></div>`).join('') + `<div class="grp pel" id="grpPel" style="left:0"><span>${GR.pelLabel}</span><i></i></div>`;
  return `<div class="card live"><div class="live-top"><div class="row"><span class="onair">Live</span><span class="live-stage">Etappe ${s.no} · ${SUB_NAME[s.sub]}</span><span class="mut">${st.km || ''} km</span></div><div class="row"><button class="sec sm" id="liveFast"><span class="btn-label">Sneller ›</span></button><button class="sec sm" id="liveSkip"><span class="btn-label">Naar de uitslag <span class="arrow">→</span></span></button></div></div>
    <div class="liveprof" id="liveProf">${st.profile && st.profile.length ? profileTv(st, { h: 150, extra: groups }) : ''}<div class="livezoom" id="liveZoom"></div></div>
    <div class="live-hud"><div class="livekm" id="liveKm"></div><div class="hud-mid mut" id="liveMid"></div><div class="livegap" id="liveGap"></div></div>
    ${!isTT && s.vlucht && s.vlucht.length ? '<div class="breakbar hide" id="liveBreak"></div>' : ''}
    <div class="lowerthird" id="liveLt"></div><div id="livePodium"></div>
    <div class="livefeed" id="liveFeed"></div></div>`;
}
function podiumHtml(ids, gapOf) {
  const order = [1, 0, 2].filter(i => ids[i] != null);
  return `<div class="podium">${order.map(i => { const r = G.byId[ids[i]], t = G.teams[r.teamIdx]; return `<div class="step p${i + 1}">${jerseySvg(t.color || '#64748b', t.color2 || '#fff', 'kit big')}<b>${esc(r.name)}</b><small>${esc(t.name)}${i && gapOf ? ' · ' + gapOf(ids[i]) : ''}</small><div class="block2">${i + 1}</div></div>`; }).join('')}</div>`;
}
function runLive(s, onDone) {
  stopLive();
  const st = s.detail || {}, km = st.km || 180, F = s.full || [], isTT = s.profile === 'TT';
  const ev = isTT ? [] : liveTimeline(s);
  // tijdrit: de laatste tien komen een voor een binnen, de hot seat wisselt
  if (isTT) {
    const top = F.slice(0, 10).reverse(), nm = id => esc(G.byId[id].name);
    top.forEach((x, i) => {
      const prev = top[i - 1], d = prev ? Math.round(prev.gap - x.gap) : 0, last = i === top.length - 1;
      const html = !prev ? `${nm(x.id)} zet de eerste richttijd neer` : last ? `${nm(x.id)} is de snelste: ${F[1] ? fmtT(F[1].gap) + ' sneller dan ' + nm(F[1].id) : 'niemand komt in de buurt'}` : d > 0 ? `${nm(x.id)} is ${d} s sneller dan ${nm(prev.id)} en neemt de hot seat over` : `${nm(x.id)} evenaart de tijd van ${nm(prev.id)}`;
      ev.push({ p: 0.1 + 0.85 * i / Math.max(1, top.length - 1), html, me: G.byId[x.id].teamIdx === G.human, fin: last, id: x.id });
    });
  }
  // voorsprong van de vlucht: groeit, en zakt naar nul waar ze wordt ingelopen
  const vl = !isTT && s.vlucht && s.vlucht.length, won = s.vluchtWon;
  const firstPel = won ? F.find(x => !(s.vlucht || []).includes(x.id)) : null, endGap = firstPel ? firstPel.gap : 0;
  const maxGap = vl ? Math.max(endGap + 90, won ? 360 : 240) : 0;
  const gapAt = p => !vl ? null : p < 0.4 ? maxGap * Math.min(1, p / 0.35) : won ? maxGap + (endGap - maxGap) * (p - 0.4) / 0.6 : Math.max(0, maxGap * (1 - (p - 0.4) / 0.46));
  // een kopgroep uit de uitslag: wie samen (binnen 15") voor de rest aankwam, met minstens 15" voorsprong
  // groepen uit de uitslag: wie samen aankwam; het peloton is de grootste groep, de rest rijdt ervoor of erachter
  const GR = isTT ? null : groupsOf(s, st, km), sel = GR && !won ? GR.sel : null;
  const growAt = (x, pp) => Math.min(1, Math.max(0, (pp * km - x.from) / Math.max(1, x.span || km - x.from)));
  const selAt = pp => !sel ? 0 : sel.lead * growAt(sel, pp); // voorsprong van de kop op het peloton
  // volgende punt van betekenis op het parcours
  const marks = [];
  (st.climbKm || []).forEach((k, i) => marks.push([k, (st.climbs[i] === 'HC' ? 'Beklimming buiten categorie' : 'Beklimming cat. ' + st.climbs[i])]));
  if (st.sprintKm && !isTT) marks.push([st.sprintKm, 'Tussensprint']);
  marks.sort((a, b) => a[0] - b[0]);
  // finale: de laatste kilometers in beeld, met de koplopers bij naam; daar loopt de uitzending ook trager
  const FIN = isTT ? 0 : km > 40 ? 15 : Math.round(km * 0.35), startP = isTT ? 2 : 1 - FIN / km;
  const zoom = !isTT && st.profile && st.profile.length ? finaleSetup(s, st, km, FIN, sel) : null;
  let zoomOn = false, hold = 0;
  let p = 0, shown = 0, speed = 1, ended = false, best = null;
  const total = isTT ? 14000 : 26000, step = 120;
  const feed = $('liveFeed'), lt = $('liveLt');
  const brk = vl ? breakSetup(s, st, km, won) : null;
  const showLt = e => {
    if (!lt) return;
    const [ic, kind] = liveIcon(e.html);
    lt.querySelectorAll('.lt').forEach(o => { o.classList.add('out'); setTimeout(() => o.remove(), 400); });
    const d = document.createElement('div');
    d.className = 'lt' + (e.me ? ' me' : '') + (e.fin ? ' fin' : '') + (kind ? ' k-' + kind : '');
    d.innerHTML = `<span class="ic">${ic}</span><span class="tx">${e.html}</span>`;
    lt.appendChild(d);
  };
  const finish = () => {
    if (ended) return; ended = true;
    const pod = $('livePodium');
    if (pod && F.length) pod.innerHTML = podiumHtml(F.slice(0, 3).map(x => x.id), id => { const x = F.find(y => y.id === id); return x && x.gap ? '+' + fmtT(x.gap) : 'z.t.'; });
    if ($('liveSkip')) $('liveSkip').innerHTML = '<span class="btn-label">Volledige uitslag <span class="arrow">→</span></span>';
    LIVE.doneT = setTimeout(() => { if ($('livePodium')) onDone(); }, 7000);
  };
  const tick = () => {
    if (hold > 0) { hold -= step * speed; return; } // even stilstaan om het verslag te lezen
    p = Math.min(1.02, p + step / total * speed * (p >= startP ? 0.38 : 1));
    const pp = Math.min(1, p), left = Math.max(0, km * (1 - pp));
    if (brk) brk.update(pp, gapAt(pp));
    const pel = $('grpPel'), vg = $('grpVl');
    if (pel) { pel.style.left = (pp * 100) + '%'; pel.classList.toggle('end', pp > 0.93); }
    const g = gapAt(pp);
    if (vg) {
      const on = g != null && (g >= 5 || pp < 0.5) && pp > 0.04;
      vg.classList.toggle('hide', !on);
      if (on) { const x = Math.min(1, pp + g / 3600 * 42 * 3 / km); vg.style.left = (x * 100) + '%'; vg.classList.toggle('end', x > 0.93); } // het gat wat uitvergroot, zoals op tv
    }
    if ($('liveKm')) $('liveKm').innerHTML = isTT ? `<small>Tijdrit</small>${best ? 'Hot seat' : 'Start'}` : pp >= 1 ? '<small>Etappe</small>Finish' : left < 1 ? `<small>Laatste kilometer</small>1 km<span class="flamme"></span>` : `<small>Nog te rijden</small>${Math.round(left)} km`;
    if ($('liveMid')) {
      if (isTT) $('liveMid').innerHTML = best ? `Beste tijd: <b>${esc(G.byId[best].name)}</b>` : 'De renners vertrekken een voor een.';
      else { const nx = marks.find(m => m[0] > km * pp); const sgm = selAt(pp); $('liveMid').innerHTML = pp >= 1 ? '' : nx ? `Volgende: <b>${nx[1]}</b> op km ${nx[0]}` : sgm >= 4 ? `Finale · ${sel.n === 1 ? 'een renner alleen' : sel.n + ' renners'} voor het peloton` : (gapAt(pp) || 0) >= 5 ? 'Finale · de vlucht is nog voorop' : `Finale · ${esc(st.finish || 'aankomst')}`; }
    }
    const sg = selAt(pp);
    if (GR) GR.show.forEach((grp, k) => {
      const el = $('grpG' + k); if (!el) return;
      if (grp.rel < 0 && won) { el.classList.add('hide'); return; } // de vlucht won: die zie je al als "Kop"
      const d = -grp.rel * growAt(grp, pp), on = Math.abs(d) >= 4;
      el.classList.toggle('hide', !on);
      if (on) { const x = Math.max(0, Math.min(1, pp + Math.max(-0.25, d / 3600 * 42 * 3 / km))); el.style.left = (x * 100) + '%'; el.classList.toggle('end', x > 0.93); }
    });
    laneGroups();
    if (zoom && pp >= startP) { if (!zoomOn) { zoomOn = true; $('liveProf') && $('liveProf').classList.add('zoomed'); } zoom.update(pp); }
    if ($('liveGap')) $('liveGap').innerHTML = sg >= 4 && (g == null || (g < 5 && pp > 0.5)) ? `<span>${sel.n === 1 ? 'Solo' : 'Kopgroep · ' + sel.n}</span><b>${fmtT(sg)}</b>` : g == null ? '' : g < 5 && pp > 0.5 ? '<span>Vlucht</span><b>ingelopen</b>' : `<span>Kop · ${s.vlucht.length}</span><b>${fmtT(g)}</b>`;
    while (shown < ev.length && ev[shown].p <= p) {
      const e = ev[shown++], d = document.createElement('div');
      if (e.id) best = e.id; // van de tiende naar de snelste: wie binnenkomt, neemt de hot seat over
      d.className = 'liveev' + (e.me ? ' me' : '') + (e.fin ? ' fin' : '');
      d.innerHTML = `<span class="livekm2">${isTT ? '' : e.p >= 1 ? 'finish' : 'km ' + Math.round(km * Math.min(1, e.p))}</span><span>${e.html}</span>`;
      feed && feed.prepend(d);
      showLt(e);
      if (e.p >= startP - 0.01 && e.p < 1) hold = 2400; // in de finale: tijd om te lezen
    }
    if (p >= 1.02 && shown >= ev.length) { stopLive(); finish(); }
  };
  LIVE.timer = setInterval(tick, step);
  tick();
  if ($('liveFast')) $('liveFast').onclick = () => { speed = speed === 1 ? 4 : 1; $('liveFast').innerHTML = `<span class="btn-label">${speed === 1 ? 'Sneller ›' : 'Normaal'}</span>`; };
  if ($('liveSkip')) $('liveSkip').onclick = () => { stopLive(); onDone(); };
}
// de zoom op de finale: het profiel van de laatste kilometers, met de eerste vijf van de uitslag (en jouw beste renner)
// die naar de meet rijden; hoe dichter bij de streep, hoe meer de echte verschillen zichtbaar worden
// groepen uit de uitslag (wie binnen 15" van elkaar aankwam). Het peloton is de grootste groep. Wanneer een groep loskwam,
// kent de motor niet: voor groepen vooraan een geslaagde aanval, anders de laatste klim of het slot; wie achterop raakte, op de eerste zware klim
// groepslabels op rijen boven het profiel: elk label op de hoogste vrije rij, zodat ze elkaar niet bedekken (wie al een rij had, houdt die zolang ze vrij is)
function laneGroups() {
  const box = $('liveProf'); if (!box) return;
  const W = box.clientWidth || 1000, lanes = [];
  const els = [...box.querySelectorAll('.grp')].filter(e => !e.classList.contains('hide') && !e.closest('.livezoom'));
  const span = e => { const x = parseFloat(e.style.left || '0') / 100 * W, w = (e.querySelector('span') || e).offsetWidth + 6; return e.classList.contains('end') ? [x - w, x] : [x - w / 2, x + w / 2]; };
  const free = (l, sp) => !(lanes[l] || []).some(o => sp[0] < o[1] && sp[1] > o[0]);
  els.sort((a, b) => parseFloat(b.style.left || 0) - parseFloat(a.style.left || 0)).forEach(e => {
    const sp = span(e); let l = e.dataset.lane != null && free(+e.dataset.lane, sp) ? +e.dataset.lane : 0;
    if (!free(l, sp)) { l = 0; while (!free(l, sp)) l++; }
    (lanes[l] = lanes[l] || []).push(sp); e.dataset.lane = l; e.style.setProperty('--lane', l);
  });
}
// de vlucht van de dag, de hele rit in beeld: wie erin zit (jouw renners eerst en in het geel), het gat, wie aanvalt of lost, en wanneer ze gegrepen worden
function breakSetup(s, st, km, won) {
  const el = $('liveBreak'); if (!el) return null;
  const F = s.full || [], ids = s.vlucht.slice(), posOf = {}; F.forEach((x, i) => posOf[x.id] = x);
  const mine = id => G.byId[id] && G.byId[id].teamIdx === G.human;
  ids.sort((a, b) => mine(b) - mine(a) || (posOf[a] ? posOf[a].gap : 9e9) - (posOf[b] ? posOf[b].gap : 9e9));
  const lastClimb = (st.climbKm || []).filter(k => k < km - 2).slice(-1)[0];
  const lead = Math.min(...ids.map(id => posOf[id] ? posOf[id].gap || 0 : 9e9));
  // wie verloor in de vlucht (later dan 25" na de eerste vluchter binnen) en wie viel aan vanuit de vlucht
  const drop = {}, atk = {};
  if (won) ids.forEach(id => { const x = posOf[id]; if (x && (x.gap || 0) - lead > 25) drop[id] = (lastClimb != null && lastClimb > km * 0.5 ? lastClimb - 4 : km * 0.82) / km; });
  (s.attacks || []).filter(a => ids.includes(a.id) && a.at).forEach(a => atk[a.id] = Math.min(atk[a.id] || 9, a.at / km));
  const caughtAt = 0.86, mineIn = ids.filter(mine);
  el.innerHTML = `<div class="bb-head"><span class="bb-t">Vlucht van de dag · ${ids.length}</span><span class="bb-me">${mineIn.length ? 'Met ' + mineIn.map(id => esc(shortName(G.byId[id].name))).join(' en ') : 'Geen renner van jou mee'}</span><span class="bb-gap" id="bbGap"></span></div><div class="bb-list">` +
    ids.map(id => { const r = G.byId[id], t = G.teams[r.teamIdx] || {}; return `<span class="bb-r${mine(id) ? ' me' : ''}" id="bb${id}">${jerseySvg(t.color || '#64748b', t.color2 || '#fff', 'kit')}<b>${esc(shortName(r.name))}</b><i></i></span>`; }).join('') + '</div>';
  return {
    update(pp, g) {
      el.classList.toggle('hide', pp < 0.06);
      const caught = !won && pp >= caughtAt;
      el.classList.toggle('caught', caught);
      const gEl = $('bbGap'); if (gEl) gEl.innerHTML = caught ? `Ingelopen op ${Math.round(km * (1 - caughtAt))} km van de meet` : g != null ? `voorsprong <b>${fmtT(g)}</b>` : '';
      ids.forEach(id => { const c = $('bb' + id); if (!c) return; const d = drop[id] != null && pp >= drop[id], a = atk[id] != null && pp >= atk[id] && pp < atk[id] + 0.05;
        c.classList.toggle('drop', d); c.classList.toggle('atk', a); const tag = c.querySelector('i'); if (tag) tag.textContent = d ? 'gelost' : a ? 'valt aan' : ''; });
    }
  };
}
function groupsOf(s, st, km) {
  const F = s.full || [], cl = [];
  F.forEach((x, i) => { if (!i || (x.gap || 0) - (F[i - 1].gap || 0) >= 15) cl.push({ ids: [], t: x.gap || 0 }); cl[cl.length - 1].ids.push(x.id); });
  if (!cl.length) return { show: [], pelLabel: 'Peloton', sel: null };
  let P = 0; cl.forEach((c, j) => { if (c.ids.length > cl[P].ids.length) P = j; });
  const climbs = (st.climbKm || []).map((k, i) => [k, (st.climbs || [])[i]]);
  const lastClimb = climbs.filter(c => c[0] < km - 2).map(c => c[0]).slice(-1)[0];
  const hard = climbs.filter(c => ['HC', '1', '2'].includes(c[1])).map(c => c[0]);
  const aheadFrom = ids => { const atk = (s.attacks || []).filter(a => a.ok && a.at && ids.includes(a.id)).map(a => a.at); return atk.length ? Math.min(...atk) : lastClimb != null && lastClimb > km * 0.5 ? lastClimb - 3 : km * (s.sub === 'C' ? 0.75 : 0.85); };
  const behindFrom = j => hard.length ? (j === cl.length - 1 ? hard[0] - 5 : hard[hard.length - 1] - 4) : km * (j === cl.length - 1 ? 0.55 : 0.8);
  // waaiers: wie in de tweede waaier zat, verloor zijn tijd al halfweg (daar staat het ook in het verslag), en dat gat ging snel open
  const ech = new Set((s.echelon && s.echelon.caught) || []);
  cl.forEach((c, j) => { c.n = c.ids.length; c.rel = c.t - cl[P].t; c.from = Math.max(0, Math.min(km - 3, j < P ? aheadFrom(c.ids) : behindFrom(j)));
    if (j > P && ech.size && c.ids.filter(id => ech.has(id)).length >= c.n / 2) { c.from = 0.42 * km; c.span = 0.12 * km; c.waaier = true; } });
  const nm = c => c.n === 1 ? shortName(G.byId[c.ids[0]].name) : null;
  const show = [];
  if (P > 0) { const c = cl[0]; show.push(Object.assign(c, { cls: 'sel', lvl: 0, label: nm(c) || (P === 1 ? 'Kopgroep · ' : 'Kop · ') + c.n })); }
  if (P > 1) { const c = cl[P - 1]; show.push(Object.assign(c, { cls: 'sel2', lvl: 1, label: nm(c) || 'Groep · ' + c.n })); }
  const backLabel = (c, last) => c.waaier ? 'Tweede waaier · ' + c.n : last && c.n >= 8 && c.rel > 480 ? 'Gruppetto · ' + c.n : nm(c) || (last && P < cl.length - 2 ? 'Achter · ' : 'Groep · ') + c.n;
  if (P < cl.length - 1) { const c = cl[P + 1]; show.push(Object.assign(c, { cls: 'back', lvl: 0, label: backLabel(c, P + 1 === cl.length - 1) })); }
  if (P < cl.length - 2) { const c = cl[cl.length - 1]; show.push(Object.assign(c, { cls: 'back', lvl: 1, label: backLabel(c, true) })); }
  const w = cl.find(c => c.waaier); // de tweede waaier altijd tonen
  if (w && !show.includes(w)) { const k = show.map(x => x.cls).lastIndexOf('back'); const e = Object.assign(w, { cls: 'back', lvl: k >= 0 ? show[k].lvl : 0, label: backLabel(w, false) }); if (k >= 0 && show.filter(x => x.cls === 'back').length >= 2) show[k] = e; else show.push(e); }
  const sel = P > 0 ? { ids: cl[0].ids, n: cl[0].n, gap: Math.min(600, cl[1].t - cl[0].t), lead: Math.min(900, -cl[0].rel), from: cl[0].from } : null;
  return { show, pelLabel: 'Peloton · ' + cl[P].n, sel };
}
function finaleSetup(s, st, km, FIN, sel) {
  const el = $('liveZoom'), F = s.full || [];
  if (!el || !F.length) return null;
  const from = km - FIN, prof = st.profile, n = prof.length, N = 60;
  const at = k => { const f = Math.min(1, Math.max(0, k / km)) * (n - 1), i = Math.floor(f), t = f - i; return prof[i] + ((prof[Math.min(n - 1, i + 1)] || prof[i]) - prof[i]) * t; };
  const zprof = Array.from({ length: N }, (_, i) => at(from + FIN * i / (N - 1)));
  const cl = (st.climbKm || []).map((k, i) => [k - from, (st.climbs || [])[i]]).filter(x => x[0] > 0 && x[0] <= FIN);
  const zst = { type: st.type, km: FIN, profile: zprof, climbKm: cl.map(x => x[0]), climbs: cl.map(x => x[1]) };
  const max = Math.max(...zprof, 60), yAt = k => at(from + Math.min(FIN, Math.max(0, k))) / max;
  const front = F.slice(0, Math.max(5, sel ? Math.min(sel.n + 2, 7) : 5)).map(x => x), mine = F.slice(5, 30).find(x => G.byId[x.id] && G.byId[x.id].teamIdx === G.human);
  if (mine) front.push(mine);
  const rid = front.map((x, i) => ({ id: x.id, gap: Math.min(x.gap || 0, sel ? sel.gap + 150 : 150), pos: i + 1 + (x === mine ? F.indexOf(mine) - i : 0) }));
  const dots = rid.map((x, i) => { const r = G.byId[x.id], t = G.teams[r.teamIdx] || {}; return `<div class="zr${r.teamIdx === G.human ? ' me' : ''}" id="zr${i}" style="--c:${t.color || '#9aa1ad'};--c2:${t.color2 || '#fff'}"><span class="nm">${esc(shortName(r.name))}</span><i></i></div>`; }).join('');
  el.innerHTML = `<div class="zhead"><span class="onair">Finale</span>Laatste ${FIN} km</div>` + profileTv(zst, { h: 150, extra: dots });
  return {
    update(pp) {
      const xk = pp * km - from, f = Math.pow(Math.min(1, Math.max(0, xk / FIN)), 1.6), MAG = 3;
      // echte verschillen (uitvergroot), en op de streep ook de volgorde bij een sprint (een paar fietslengtes)
      // met een kopgroep: het gat groeit vanaf waar ze wegreden, binnen de groep pas op het einde
      const fs = sel ? Math.min(1, Math.max(0, (pp * km - sel.from) / Math.max(1, km - sel.from))) : f;
      const pos = rid.map(x => { const inSel = sel && sel.ids.includes(x.id), behind = sel && !inSel ? sel.gap : 0, rest = (x.gap - behind); return Math.max(0, Math.min(FIN, xk - behind / 3600 * 45 * MAG * fs - Math.max(0, rest) / 3600 * 45 * MAG * f - (x.pos - 1) * 0.09 * Math.pow(f, 4))); });
      // namen op de laagste rij waar ze niets bedekken
      // vaste volgorde (de uitslag) en wie al een rij had, houdt die zolang ze vrij is: anders springen de namen heen en weer
      const W = el.clientWidth || 1000, rows = [], free = (r, span) => !(rows[r] && rows[r].some(o => span[0] < o[1] + 4 && span[1] > o[0] - 4));
      pos.forEach((v, i) => {
        const d = $('zr' + i); if (!d) return;
        const end = v > FIN * 0.88, x = v / FIN * W, w = (d.querySelector('.nm').textContent.length * 6.6 + 18), span = end ? [x - w, x] : [x - w / 2, x + w / 2];
        let r = d.dataset.row != null && free(+d.dataset.row, span) ? +d.dataset.row : 0; if (r === 0) while (!free(r, span)) r++;
        d.dataset.row = r;
        (rows[r] = rows[r] || []).push(span);
        d.style.left = (v / FIN * 100).toFixed(2) + '%'; d.style.bottom = (yAt(v) * 74).toFixed(1) + '%'; d.style.setProperty('--row', r); d.classList.toggle('end', end);
      });
    }
  };
}
const _stopLive = stopLive;
stopLive = function () { _stopLive(); if (LIVE.doneT) clearTimeout(LIVE.doneT); LIVE.doneT = null; };

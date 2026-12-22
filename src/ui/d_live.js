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
  const groups = isTT ? '' : `<div class="grp vl hide" id="grpVl"><span>Kop</span><i></i></div><div class="grp pel" id="grpPel" style="left:0"><span>Peloton</span><i></i></div>`;
  return `<div class="card live"><div class="live-top"><div class="row"><span class="onair">Live</span><span class="live-stage">Etappe ${s.no} · ${SUB_NAME[s.sub]}</span><span class="mut">${st.km || ''} km</span></div><div class="row"><button class="sec sm" id="liveFast"><span class="btn-label">Sneller ›</span></button><button class="sec sm" id="liveSkip"><span class="btn-label">Naar de uitslag <span class="arrow">→</span></span></button></div></div>
    <div class="liveprof">${st.profile && st.profile.length ? profileTv(st, { h: 150, extra: groups }) : ''}</div>
    <div class="live-hud"><div class="livekm" id="liveKm"></div><div class="hud-mid mut" id="liveMid"></div><div class="livegap" id="liveGap"></div></div>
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
  // volgende punt van betekenis op het parcours
  const marks = [];
  (st.climbKm || []).forEach((k, i) => marks.push([k, (st.climbs[i] === 'HC' ? 'Beklimming buiten categorie' : 'Beklimming cat. ' + st.climbs[i])]));
  if (st.sprintKm && !isTT) marks.push([st.sprintKm, 'Tussensprint']);
  marks.sort((a, b) => a[0] - b[0]);
  let p = 0, shown = 0, speed = 1, ended = false, best = null;
  const total = isTT ? 14000 : 26000, step = 120;
  const feed = $('liveFeed'), lt = $('liveLt');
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
    p = Math.min(1.02, p + step / total * speed);
    const pp = Math.min(1, p), left = Math.max(0, km * (1 - pp));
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
      else { const nx = marks.find(m => m[0] > km * pp); $('liveMid').innerHTML = pp >= 1 ? '' : nx ? `Volgende: <b>${nx[1]}</b> op km ${nx[0]}` : `Finale · ${esc(st.finish || 'aankomst')}`; }
    }
    if ($('liveGap')) $('liveGap').innerHTML = g == null ? '' : g < 5 && pp > 0.5 ? '<span>Vlucht</span><b>ingelopen</b>' : `<span>Kop · ${s.vlucht.length}</span><b>${fmtT(g)}</b>`;
    while (shown < ev.length && ev[shown].p <= p) {
      const e = ev[shown++], d = document.createElement('div');
      if (e.id) best = e.id; // van de tiende naar de snelste: wie binnenkomt, neemt de hot seat over
      d.className = 'liveev' + (e.me ? ' me' : '') + (e.fin ? ' fin' : '');
      d.innerHTML = `<span class="livekm2">${isTT ? '' : e.p >= 1 ? 'finish' : 'km ' + Math.round(km * Math.min(1, e.p))}</span><span>${e.html}</span>`;
      feed && feed.prepend(d);
      showLt(e);
    }
    if (p >= 1.02 && shown >= ev.length) { stopLive(); finish(); }
  };
  LIVE.timer = setInterval(tick, step);
  tick();
  if ($('liveFast')) $('liveFast').onclick = () => { speed = speed === 1 ? 4 : 1; $('liveFast').innerHTML = `<span class="btn-label">${speed === 1 ? 'Sneller ›' : 'Normaal'}</span>`; };
  if ($('liveSkip')) $('liveSkip').onclick = () => { stopLive(); onDone(); };
}
const _stopLive = stopLive;
stopLive = function () { _stopLive(); if (LIVE.doneT) clearTimeout(LIVE.doneT); LIVE.doneT = null; };

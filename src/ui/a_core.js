// ---------- basis: tekenen, profielen, truitjes ----------
// scherm wisselen met een korte binnenkomst; hertekenen op hetzelfde scherm gebeurt zonder animatie
let SCREEN = '', LASTTAB = null;
function paint(html, key) {
  const a = $('app');
  a.innerHTML = html;
  if (key !== SCREEN) { a.classList.remove('enter'); void a.offsetWidth; a.classList.add('enter'); SCREEN = key; }
  else a.classList.remove('enter');
}
const FAMC = { F: '#9aa1ad', H: '#b392ff', M: '#ff5d8f', C: '#d49a4a', TT: '#5aa2ff' };
let SVGID = 0;
// klein profiel (parcourslijst, statusbalk)
function profileSvg(prof, fam, w = 160, hh = 34) {
  const max = Math.max(...prof, 60), n = prof.length, id = 'pg' + (++SVGID), col = FAMC[fam] || '#9aa1ad';
  const pts = prof.map((v, i) => (i * w / (n - 1)).toFixed(1) + ',' + (hh - v / max * (hh - 3)).toFixed(1));
  return `<svg viewBox="0 0 ${w} ${hh}" preserveAspectRatio="none" class="psvg"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".55"/><stop offset="1" stop-color="${col}" stop-opacity=".04"/></linearGradient></defs><polygon points="0,${hh} ${pts.join(' ')} ${w},${hh}" fill="url(#${id})"/><polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
}
// hoogtemeters (alleen weergave): afgeleid uit het profiel en de categorie van elke klim; de motor rekent er niet mee
const ELEV_CAT = { HC: [1300, 7.8, 180], '1': [900, 7.0, 140], '2': [520, 6.2, 95], '3': [290, 5.6, 55], '4': [160, 5.0, 45] };
const ELEV_ROLL = { F: 5, H: 8, C: 6, M: 6, TT: 4 }, ELEV_BASE = { F: [20, 150], C: [20, 80], H: [80, 250], M: [300, 600], TT: [20, 200] };
function elevOf(st) {
  if (!st || !st.profile || !st.profile.length) return null;
  if (st._elev) return st._elev;
  const prof = st.profile, n = prof.length, km = st.km || 180, fam = FAM[st.type] || 'F', lim = (v, a, b) => Math.min(b, Math.max(a, v));
  let seed = (km * 7 + prof.reduce((a, v, i) => a + v * (i + 3), 0)) % 233280;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const min = Math.min(...prof);
  const climbs = (st.climbs || []).map((cat, i) => {
    const k = (st.climbKm || [])[i] ?? km, idx = Math.round(lim(k / km, 0, 1) * (n - 1)), E = ELEV_CAT[cat] || ELEV_CAT['4'];
    let foot = prof[idx]; for (let j = idx; j >= Math.max(0, idx - 6); j--) foot = Math.min(foot, prof[j]);
    const units = Math.max(1, prof[idx] - foot);
    if (st.climbLen && st.climbLen[i] != null) { const len = st.climbLen[i], grad = st.climbGrad[i]; return { cat, km: k, idx, units, rise: Math.round(len * grad * 10), grad, len, ch: typeof climbChar === 'function' ? climbChar(st, i) : null }; } // v15: de motor bepaalt lengte en stijging
    const rise = Math.round(E[0] * lim(units / E[2], 0.8, 1.25) * (0.92 + rnd() * 0.16) / 10) * 10;
    const grad = Math.round((E[1] + (rnd() - 0.5) * 1.6) * 10) / 10;
    return { cat, km: k, idx, units, rise, grad, len: Math.round(rise / (grad * 10) * 10) / 10, ch: null };
  });
  const big = climbs.slice().sort((a, b) => b.rise - a.rise)[0];
  const scale = big ? big.rise / Math.max(10, prof[big.idx] - min) : 3, B = ELEV_BASE[fam] || ELEV_BASE.F;
  const base = Math.round((B[0] + rnd() * B[1]) / 10) * 10;
  const alt = prof.map(v => Math.round(base + (v - min) * scale));
  const gain = Math.round((climbs.reduce((a, c) => a + c.rise, 0) + (ELEV_ROLL[fam] || 5) * km) / 10) * 10;
  return (st._elev = { climbs, alt, gain, max: Math.max(...alt), base });
}
const climbAt = (st, k) => { const e = elevOf(st); return e ? e.climbs.reduce((b, c) => !b || Math.abs(c.km - k) < Math.abs(b.km - k) ? c : b, null) : null; };
const SHORT_KM = { HC: 14, '1': 10, '2': 7 };
const chWord = (ch, c) => ch == null ? '' : ch > 0.33 ? (c && c.len >= (SHORT_KM[c.cat] || 99) ? 'steil' : 'kort en steil') : ch < -0.33 ? 'lang en geleidelijk' : '';
const climbTxt = c => c ? `${String(c.len).replace('.', ',')} km aan ${String(c.grad).replace('.', ',')}%${chWord(c.ch, c) ? ' · ' + chWord(c.ch, c) : ''}` : '';
const hm = v => `${Math.round(v).toLocaleString('nl-BE')} m`;
// groot profiel zoals op tv: hoogtelijn, beklimmingen met hun categorie, tussensprint, finish en kilometers
const CAT_COL = { HC: '#e3322b', '1': '#ff6a1f', '2': '#ff9d1f', '3': '#f2c21b', '4': '#9aa1ad' };
function profileTv(st, { h = 150, axis = true, marks = true, extra = '' } = {}) {
  const prof = st.profile || [], km = st.km || 180, fam = FAM[st.type] || 'F', col = FAMC[fam];
  if (!prof.length) return '';
  const max = Math.max(...prof, 60), n = prof.length, W = 1000, H = 100, id = 'pt' + (++SVGID);
  const yAt = k => { const f = Math.min(1, Math.max(0, k / km)) * (n - 1), i = Math.floor(f), t = f - i; const v = prof[i] + ((prof[Math.min(n - 1, i + 1)] || prof[i]) - prof[i]) * t; return v / max; };
  const pts = prof.map((v, i) => (i * W / (n - 1)).toFixed(1) + ',' + (H - v / max * (H - 26)).toFixed(1));
  let m = '';
  if (marks) {
    (st.climbKm || []).forEach((k, i) => { const c = (st.climbs || [])[i]; if (c == null) return; const top = yAt(k) * 74; const ce = climbAt(st, k); m += `<div class="pm climb" title="${c === 'HC' ? 'Buiten categorie' : 'Cat ' + c}${ce ? ' · ' + climbTxt(ce) : ''}" style="left:${(k / km * 100).toFixed(2)}%;bottom:${top.toFixed(1)}%"><i style="background:${CAT_COL[c] || '#9aa1ad'}">${c === 'HC' ? 'HC' : c}</i></div>`; });
    if (st.sprintKm && fam !== 'TT') m += `<div class="pm sprint" style="left:${(st.sprintKm / km * 100).toFixed(2)}%;bottom:${(yAt(st.sprintKm) * 74).toFixed(1)}%"><i>S</i></div>`;
    m += `<div class="pm finish" style="left:100%;bottom:${(yAt(km) * 74).toFixed(1)}%"><i></i></div>`;
  }
  let ax = '';
  if (axis) { const step = km > 150 ? 50 : km > 60 ? 25 : km > 20 ? 10 : 5; for (let k = 0; k <= km - step * 0.4; k += step) ax += `<span style="left:${(k / km * 100).toFixed(2)}%">${k}</span>`; ax = `<div class="ptv-axis">${ax}<span style="left:100%">${km} km</span></div>`; const e = elevOf(st); if (e && FAM[st.type] !== 'TT' || e && st.type === 'TTM') ax += `<div class="ptv-alt"><span>${hm(e.max)}</span><span>${hm(e.base)}</span></div>`; }
  return `<div class="ptv" style="--h:${h}px"><div class="ptv-plot"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".5"/><stop offset=".7" stop-color="${col}" stop-opacity=".08"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs><polygon points="0,${H} ${pts.join(' ')} ${W},${H}" fill="url(#${id})"/><polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>${m}${extra}</div>${ax}</div>`;
}
// truitjes: ploegkleuren en de leiderstruien
function jerseyPath(c1, c2) {
  return `<path d="M7 1.5 9.6 2.6c.7.6 2.1.6 2.8 0L15 1.5l5 3.6-2.6 4.1-1.7-1V20H4.3V8.2l-1.7 1L0 5.1z" fill="${c1}"/><path d="M4.3 11.2h11.4v2.6H4.3zM0 5.1l2.6 4.1 1.7-1V7L1.1 4.3zM20 5.1l-2.6 4.1-1.7-1V7l3.2-2.7z" fill="${c2}"/><path d="M7 1.5 9.6 2.6c.7.6 2.1.6 2.8 0L15 1.5" fill="none" stroke="${c2}" stroke-width="1.2"/>`;
}
const jerseySvg = (c1, c2, cls = 'kit') => `<svg class="${cls}" viewBox="0 0 20 21.5" aria-hidden="true">${jerseyPath(c1, c2)}</svg>`;
const JERSEY = {
  gc: `<svg class="jersey" viewBox="0 0 20 21.5"><path d="M7 1.5 9.6 2.6c.7.6 2.1.6 2.8 0L15 1.5l5 3.6-2.6 4.1-1.7-1V20H4.3V8.2l-1.7 1L0 5.1z" fill="#ffd31a"/></svg>`,
  green: `<svg class="jersey" viewBox="0 0 20 21.5"><path d="M7 1.5 9.6 2.6c.7.6 2.1.6 2.8 0L15 1.5l5 3.6-2.6 4.1-1.7-1V20H4.3V8.2l-1.7 1L0 5.1z" fill="#1fb35a"/></svg>`,
  kom: `<svg class="jersey" viewBox="0 0 20 21.5"><path d="M7 1.5 9.6 2.6c.7.6 2.1.6 2.8 0L15 1.5l5 3.6-2.6 4.1-1.7-1V20H4.3V8.2l-1.7 1L0 5.1z" fill="#fff"/><g fill="#e3322b"><circle cx="7" cy="7" r="1.3"/><circle cx="12.5" cy="6" r="1.3"/><circle cx="9.5" cy="11" r="1.3"/><circle cx="14.5" cy="11.5" r="1.3"/><circle cx="6.5" cy="15" r="1.3"/><circle cx="12" cy="16.5" r="1.3"/></g></svg>`
};
const STAT_COL = { GC: '#1fb35a', CLB: '#ff5d8f', HIL: '#b392ff', SPR: '#ffd31a', CLS: '#d49a4a', TT: '#5aa2ff' };
function miniStats(r, sub) {
  const hot = STAT_FOR[sub] || [];
  return '<div class="ministats">' + STATS.map(([k, l]) => `<span class="${hot.includes(k) ? 'hot' : ''}" title="${l}: ${STAT_HELP[k]}"><i>${STAT_SHORT[k]}</i><b style="color:${STAT_COL[k]}">${r.pct[k]}</b></span>`).join('') + '</div>';
}
function statBlock(r) {
  return '<div class="stats">' + STATS.map(([k, l]) => `<div title="${STAT_HELP[k]}">${l} <b class="fr">${r.pct[k]}</b><div class="bar"><div style="transform:scaleX(${r.pct[k] / 100});background:${STAT_COL[k]}"></div></div></div>`).join('') + '</div>';
}
const stamCol = v => v >= 70 ? '#1fb35a' : v >= 45 ? '#f2c21b' : v >= 25 ? '#ff8a1f' : '#e3322b';
function stamBar(v) { return `<span class="stam" title="Stamina"><span class="track"><div style="width:${Math.max(2, v)}%;background:${stamCol(v)}"></div></span>${Math.round(v)}</span>`; }
const climbsTxt = s => s.climbs && s.climbs.length ? s.climbs.map(c => c === 'HC' ? 'HC' : 'cat ' + c).join(', ') : (s.cobbles ? s.cobbles + ' kasseistroken' : 'geen beklimmingen');
const weatherIcon = w => !w ? '' : (w.wind ? '<span title="zijwind">≋ zijwind</span>' : '') + (w.rain ? '<span title="regen">☂ regen</span>' : '') || '';
// het hele parcours: samenvatting en elke rit met zijn profiel
function courseHtml(course, openAll) {
  const sum = {}; let km = 0, no = 0;
  course.forEach(s => { if (s.type !== 'REST') { sum[s.type] = (sum[s.type] || 0) + 1; km += s.km || 0; } });
  const gain = course.reduce((a, s) => a + (s.type !== 'REST' && FAM[s.type] !== 'TT' && elevOf(s) ? elevOf(s).gain : 0), 0);
  let h = `<div class="card"><h2>Parcours <span class="mut">${km.toLocaleString('nl-BE')} km · ${gain ? Math.round(gain).toLocaleString('nl-BE') + ' hoogtemeters · ' : ''}${course.filter(c => c.type !== 'REST').length} ritten</span></h2><div class="course-sum">` + Object.entries(sum).map(([k, v]) => `<span class="pill ${FAM[k]}">${v} × ${SUB_NAME[k]}</span>`).join('') + `</div><details${openAll ? ' open' : ''}><summary>Alle ritten bekijken</summary><div class="mt8">`;
  course.forEach(s => {
    if (s.type === 'REST') { h += '<div class="course-row rest"><span></span><span>Rustdag</span></div>'; return; }
    no++; h += `<div class="course-row"><span class="no">${no}</span><span><span class="pill ${FAM[s.type]}">${SUB_NAME[s.type]}</span></span><span class="num mut">${s.km} km${FAM[s.type] !== 'TT' && elevOf(s) ? ` · ${hm(elevOf(s).gain)}` : ''}</span><span class="prof">${profileSvg(s.profile, FAM[s.type], 200, 30)}</span><span class="clm mut">${climbsTxt(s)} · ${s.finish}</span></div>`;
  });
  return h + '</div></details></div>';
}
function render() {
  if (!G) return;
  if (G.phase === 'draft') return renderDraft();
  if (G.phase === 'tour') return renderStagePlan();
  renderEnd();
}
function me() { return G.teams[G.human]; }
const nmOf = id => esc(G.byId[id].name);
const shortName = n => { const p = String(n).split(' '); return p.length > 1 ? p[0][0] + '. ' + p.slice(1).join(' ') : n; };
// eigen dialoogvenster in plaats van de grijze browsermelding; geeft true (bevestigd), false (de tweede knop) of null (weggeklikt) terug
function askDialog({ title, body = '', ok = 'OK', cancel = 'Annuleren', danger = false, eyebrow = '', check = '' }) { // met check: een vinkje; het antwoord is dan { ok, checked }
  return new Promise(resolve => {
    const host = document.createElement('div');
    host.innerHTML = `<div class="sheet-bg dlg-bg"><div class="sheet dlg" role="dialog" aria-modal="true"><div class="sheet-b">${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ''}<h2 class="m0 mt4">${title}</h2>${body ? `<div class="dlg-body">${body}</div>` : ''}${check ? `<label class="check mt8"><input type="checkbox" id="dlgCheck"><span>${check}</span></label>` : ''}</div><div class="sheet-f">${cancel ? `<button class="sec" data-a="0"><span class="btn-label">${cancel}</span></button>` : ''}<button class="${danger ? 'danger' : ''}" data-a="1"><span class="btn-label">${ok}${danger ? '' : ' <span class="arrow">→</span>'}</span></button></div></div></div>`;
    document.body.appendChild(host);
    const done = v => { document.removeEventListener('keydown', key); host.querySelector('.dlg-bg').classList.add('closing'); setTimeout(() => host.remove(), 180); resolve(v); };
    const key = e => { if (e.key === 'Escape') done(null); if (e.key === 'Enter') done(true); };
    document.addEventListener('keydown', key);
    host.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const yes = b.dataset.a === '1', c = host.querySelector('#dlgCheck'); done(check ? (yes ? { ok: true, checked: !!(c && c.checked) } : null) : yes); });
    host.querySelector('.dlg-bg').onclick = e => { if (e.target.classList.contains('dlg-bg')) done(null); };
    setTimeout(() => host.querySelector('[data-a="1"]').focus(), 50);
  });
}
const notify = (msg, title = 'Dat lukte niet') => askDialog({ title, body: esc(msg), ok: 'OK', cancel: '' });
// korte uitleg bij de zes stats
function statLegend() {
  return `<details class="legend"><summary>Wat betekenen de stats?</summary><div class="legend-grid">${STATS.map(([k, l]) => `<div><b style="color:${STAT_COL[k]}">${STAT_SHORT[k]}</b> <b>${l}</b><span>${STAT_HELP[k]}</span></div>`).join('')}</div></details>`;
}

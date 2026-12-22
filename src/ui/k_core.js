const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtT = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + 'u' : '') + String(m).padStart(h ? 2 : 1, '0') + "'" + String(x).padStart(2, '0') + '"'; };
const ROLE = { kopman: 'Kopman', knecht: 'Knecht', vlucht: 'Vlucht', vrij: 'Vrijbuiter', shadow: 'Schaduwkopman', grup: 'Groupetto', beschermd: 'Beschermd' };
// waarom een renner uitviel, in gewone woorden
const OUT_TXT = w => ({ 'opgave': 'gevallen, opgegeven', 'opgave (uitgeput)': 'uitgeput, opgegeven', 'buiten tijd': 'buiten de tijd' })[w] || w;
const CATN = { GC: 'Ronderenner', CLB: 'Klimmer', SPR: 'Sprinter', HIL: 'Puncheur', CLS: 'Rouleur', TT: 'Tijdrijder' };
const STATS = [['GC', 'Uithouding', '#4ade80'], ['CLB', 'Klimmen', '#f472b6'], ['HIL', 'Heuvels', '#c084fc'], ['SPR', 'Sprint', '#facc15'], ['CLS', 'Kracht', '#f87171'], ['TT', 'Tijdrit', '#60a5fa']];
const fx = f => '×' + (f || 1).toFixed(2).replace('.', ',');
let RES_STAGE = null, RES_FOR = null; // welke rit er in de uitslag getoond wordt (null = de laatste)
let G = null, PLAN = null, LASTLOG = null, PREV = null, RES_SORT = 'pos', TAB = 'plan';
function setResSort(k) { RES_SORT = k; const y = window.scrollY; render(); window.scrollTo(0, y); }
const STAT_FOR = { F: ['SPR'], H: ['HIL', 'CLS', 'SPR'], HU: ['HIL', 'CLB'], M: ['CLB', 'GC'], MU: ['CLB', 'GC'], C: ['CLS'], TT: ['TT'], TTS: ['TT'], TTL: ['TT'], TTM: ['TT', 'CLB'] };
const STAT_SHORT = { GC: 'UIT', CLB: 'KLI', HIL: 'HEU', SPR: 'SPR', CLS: 'KRA', TT: 'TIJ' };
// waar elke stat voor telt in de koers
const STAT_HELP = { GC: 'Herstel na elke rit, en volhouden in bergritten en lange tijdritten.', CLB: 'Bergritten en bergaankomsten.', HIL: 'Heuvelritten en heuvelaankomsten.', SPR: 'Massasprints, tussensprints en de lead-out.', CLS: 'Vlak en hard rijden: kasseien, waaiers, lichte heuvelritten, korte tijdritten en achter de vlucht rijden.', TT: 'Tijdritten.' };
const strongIn = r => STATS.map(s => [s[1].toLowerCase(), r.pct[s[0]]]).sort((a, b) => b[1] - a[1]).filter(x => x[1] >= 80).slice(0, 3).map(x => x[0]).join(', ') || 'geen uitgesproken specialiteit';
let SORT = 'spec';
const RIDER_NAME = id => (G.riders.find(r => r.id === id) || {}).name || '';
function factorPreview(d, ti) {
  const HC = G.cfg.handicap || { perSd: 0, max: 0 }, str = d.rosters.map(r => teamStrength(r, G.cw)), mean = str.reduce((a, b) => a + b, 0) / str.length, sd = Math.sqrt(str.reduce((a, b) => a + (b - mean) ** 2, 0) / str.length) || 1;
  return Math.round(Math.min(1 + HC.max, Math.max(1 - HC.max, 1 - HC.perSd * (str[ti] - mean) / sd)) * 100) / 100;
}
function classificationsFor() {
  if (!G.state || !G.stageNo) return null;
  const alive = G.teams.flatMap(t => t.riders.filter(r => !r.out));
  return { gc: alive.slice().sort((a, b) => a.gcTime - b.gcTime), green: alive.slice().sort((a, b) => b.green - a.green), kom: alive.slice().sort((a, b) => b.kom - a.kom) };
}

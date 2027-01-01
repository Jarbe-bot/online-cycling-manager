// Meet de spelwaarde van elke renner: gemiddelde managerpunten over veel gesimuleerde rondes.
// v10 en later: node data/waarde.js 400 engines/v10.js riders-v10.json (meet met de nieuwe motor, laat riders-v6.json ongemoeid)
// Gebruik: maak de lijst met bouw_renners.py, kopieer die naar riders-v6.json, en voer dan uit: node data/waarde.js [aantal rondes]
// Dat voegt aan elke renner in riders-v6.json het veld ev toe (riders-v3.json blijft ongemoeid voor lopende spellen).
// De sets in de draft (motor v6) worden met deze waarde samengesteld. Op de kaarten wordt ze niet getoond.
const path = require('path'), fs = require('fs');
const E = require(path.join(__dirname, '..', process.argv[3] || 'engines/v5.js')); // met welke motor gemeten wordt
const src = path.join(__dirname, '../riders-v6.json'), out = path.join(__dirname, '..', process.argv[4] || 'riders-v6.json');
const R = JSON.parse(fs.readFileSync(src, 'utf8'));
const N = +process.argv[2] || 400, sum = {}, cnt = {};
for (let s = 0; s < N; s++) {
  const g = E.simTour(R, { seed: 5000 + s * 13, config: E.DEFAULT_CONFIG.expect ? { ...E.DEFAULT_CONFIG, expect: null } : undefined }); // geen verwachtingssimulaties nodig om waarde te meten
  g.teams.forEach(t => t.riders.forEach(r => { sum[r.id] = (sum[r.id] || 0) + (r.mpts || 0); cnt[r.id] = (cnt[r.id] || 0) + 1; }));
}
const ev = R.map(r => cnt[r.id] ? Math.round(sum[r.id] / cnt[r.id]) : 0);
// renners die (bijna) nooit gekozen werden: schat ze als de zwakste gemeten renner
const known = ev.filter((v, i) => cnt[R[i].id] >= 20), floor = Math.min(...known);
R.forEach((r, i) => { r.ev = cnt[r.id] >= 20 ? ev[i] : floor; });
fs.writeFileSync(out, JSON.stringify(R));
console.log(`${R.length} renners, ${N} rondes. Top 5:`, R.slice().sort((a, b) => b.ev - a.ev).slice(0, 5).map(r => r.name + ' ' + r.ev).join(', '));

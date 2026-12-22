// Meet de spelwaarde van elke renner: gemiddelde managerpunten over veel gesimuleerde rondes.
// Gebruik: node data/waarde.js [aantal rondes] → schrijft riders-v6.json (riders-v3.json + veld ev)
// De sets in de draft (motor v6) worden met deze waarde samengesteld. Op de kaarten wordt ze niet getoond.
const path = require('path'), fs = require('fs');
const E = require(path.join(__dirname, '../engines/v5.js'));
const src = path.join(__dirname, '../riders-v3.json'), out = path.join(__dirname, '../riders-v6.json');
const R = JSON.parse(fs.readFileSync(src, 'utf8'));
const N = +process.argv[2] || 400, sum = {}, cnt = {};
for (let s = 0; s < N; s++) {
  const g = E.simTour(R, { seed: 5000 + s * 13 });
  g.teams.forEach(t => t.riders.forEach(r => { sum[r.id] = (sum[r.id] || 0) + (r.mpts || 0); cnt[r.id] = (cnt[r.id] || 0) + 1; }));
}
const ev = R.map(r => cnt[r.id] ? Math.round(sum[r.id] / cnt[r.id]) : 0);
// renners die (bijna) nooit gekozen werden: schat ze als de zwakste gemeten renner
const known = ev.filter((v, i) => cnt[R[i].id] >= 20), floor = Math.min(...known);
R.forEach((r, i) => { r.ev = cnt[r.id] >= 20 ? ev[i] : floor; });
fs.writeFileSync(out, JSON.stringify(R));
console.log(`${R.length} renners, ${N} rondes. Top 5:`, R.slice().sort((a, b) => b.ev - a.ev).slice(0, 5).map(r => r.name + ' ' + r.ev).join(', '));

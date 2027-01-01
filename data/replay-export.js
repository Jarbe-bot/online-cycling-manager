// Speelt een geëxporteerd spel (knop "Spelgegevens downloaden") lokaal exact na, met dezelfde motor.
// gebruik: node data/replay-export.js <export.json>  → toont stand, ritwinnaars en truien
const fs = require('fs'), path = require('path');
const { replay } = require(path.join(__dirname, '../lib/game.js'));
const X = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (X.format !== 'wielermanager-export') throw new Error('Geen export van Wielermanager');
const g = replay(X.comp, X.members, X.picks, X.plans);
const nm = id => (g.byId && g.byId[id] ? g.byId[id].name : id);
console.log(`${X.comp.name} · motor ${X.comp.engine || '?'} · status ${X.comp.status} · ${X.comp.stage_no} ritten gereden · seed ${X.comp.seed}`);
(g.stages || []).forEach(s => console.log(`rit ${s.no} ${s.sub}: ${nm(s.top[0].id)}${s.vluchtWon ? ' (vlucht)' : ''}`));
if (g.teams) g.teams.slice().sort((a, b) => (b.total || 0) - (a.total || 0)).forEach((t, i) => console.log(`${i + 1}. ${t.name}${t.human ? ' *' : ''}  ${Math.round(t.total || 0)} punten`));
module.exports = { g, X };

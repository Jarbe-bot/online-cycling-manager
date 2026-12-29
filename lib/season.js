// Seizoenen: een reeks competities met dezelfde spelers, met historiek en een eeuwig klassement.
// settings.series = { id, season }, settings.prev / settings.next = de vorige en volgende competitie van de reeks.
// De samenvatting van een afgelopen seizoen wordt één keer berekend en bewaard (app_kv), zodat de historiek snel blijft.
const { replay } = require('./game');

const RANK_PTS = [10, 6, 4, 3, 2, 1]; // rangpunten onder de menselijke spelers per seizoen

const seriesOf = comp => (comp.settings && comp.settings.series) || { id: comp.id, season: 1 };

// alle competities van de reeks, van het eerste tot het laatste seizoen (via de prev/next-koppelingen)
async function chain(store, comp) {
  const list = [comp];
  let c = comp;
  for (let i = 0; i < 50 && c.settings && c.settings.prev; i++) { c = await store.getComp(c.settings.prev); if (!c) break; list.unshift(c); }
  c = comp;
  for (let i = 0; i < 50 && c.settings && c.settings.next; i++) { c = await store.getComp(c.settings.next); if (!c) break; list.push(c); }
  return list;
}

// wat er van een afgelopen ronde bewaard blijft
function summarize(comp, members, g) {
  const byId = {};
  g.teams.forEach((t, i) => t.riders.forEach(r => { byId[r.id] = { name: r.name, team: i }; }));
  const human = {};
  members.forEach(m => { if (m.team_idx != null) human[m.team_idx] = m; });
  const teamName = i => (human[i] ? human[i].team_name : g.teams[i].name);
  const rider = r => r && byId[r.id] ? { name: byId[r.id].name, team: byId[r.id].team, teamName: teamName(byId[r.id].team), user: human[byId[r.id].team] ? human[byId[r.id].team].user_id : null } : null;
  const ranked = g.teams.map((t, i) => i).sort((a, b) => g.teams[b].total - g.teams[a].total);
  const cl = g.cl || {};
  const stages = (g.stages || []).filter(s => !s.rest && s.top && s.top[0]).map(s => ({ no: s.no, sub: s.sub, winner: rider(s.top[0]) }));
  const humans = ranked.filter(i => human[i]);
  const players = humans.map((i, k) => {
    const m = human[i], t = g.teams[i];
    const wins = {};
    stages.filter(s => s.winner && s.winner.team === i).forEach(s => { wins[s.sub] = (wins[s.sub] || 0) + 1; });
    const jerseys = ['gc', 'green', 'kom'].filter(k2 => cl[k2] && cl[k2][0] && byId[cl[k2][0].id] && byId[cl[k2][0].id].team === i);
    return { user: m.user_id, teamName: m.team_name, color: m.color || null, color2: m.color2 || '#ffffff', place: ranked.indexOf(i) + 1, humanPlace: k + 1, rankPts: RANK_PTS[k] || 0, total: t.total, raw: t.raw, factor: t.factor, wins, jerseys };
  });
  return {
    id: comp.id, name: comp.name, season: seriesOf(comp).season, engine: (comp.settings || {}).engine || null,
    winner: { teamName: teamName(ranked[0]), human: !!human[ranked[0]], total: g.teams[ranked[0]].total },
    jerseys: { gc: rider(cl.gc && cl.gc[0]), green: rider(cl.green && cl.green[0]), kom: rider(cl.kom && cl.kom[0]) },
    stages, players
  };
}

async function seasonSummary(store, comp) {
  const key = 'season:' + comp.id;
  const have = await store.getKV(key);
  if (have) return have;
  const [members, picks, plans] = await Promise.all([store.members(comp.id), store.picks(comp.id), store.plans(comp.id)]);
  const sum = summarize(comp, members, replay(comp, members, picks, plans));
  await store.putKV(key, sum);
  return sum;
}

// historiek van de reeks: afgelopen seizoenen + eeuwig klassement tussen de menselijke spelers
async function history(store, comp) {
  const list = await chain(store, comp);
  const seasons = [];
  for (const c of list) {
    if (c.status === 'done') seasons.push({ ...(await seasonSummary(store, c)), status: 'done' });
    else seasons.push({ id: c.id, name: c.name, season: seriesOf(c).season, status: c.status });
  }
  const table = {};
  seasons.filter(s => s.status === 'done').forEach(s => s.players.forEach(p => {
    const row = table[p.user] ||= { user: p.user, teamName: p.teamName, color: p.color, color2: p.color2, seasons: 0, titles: 0, rankPts: 0, points: 0, stageWins: 0, jerseys: { gc: 0, green: 0, kom: 0 } };
    row.teamName = p.teamName; row.color = p.color; row.color2 = p.color2; // de laatste naam en kleuren
    row.seasons++; row.rankPts += p.rankPts; row.points += p.total;
    if (p.humanPlace === 1) row.titles++;
    row.stageWins += Object.values(p.wins).reduce((a, b) => a + b, 0);
    p.jerseys.forEach(j => row.jerseys[j]++);
  }));
  const ranking = Object.values(table).sort((a, b) => b.rankPts - a.rankPts || b.points - a.points);
  return { series: seriesOf(comp).id, seasons, ranking, rankPts: RANK_PTS };
}

module.exports = { seriesOf, chain, summarize, seasonSummary, history, RANK_PTS };

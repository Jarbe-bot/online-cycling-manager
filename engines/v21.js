// ===== Wielermanager simulatiemotor (stap 1+2) =====
// Stats in RIDERS.s: [GC, CLS (klassiek/kasseien), TT, HIL, CLB, SPR]

const DEFAULT_CONFIG = {
  teams: 20, ridersPerTeam: 8,
  packTiers: { A: 2, B: 2, C: 3, D: 1 },
  stagePoints: [100, 80, 65, 55, 45, 38, 32, 27, 23, 19, 15, 12, 9, 6, 3],
  // punten per type rit (managerpunten voor de uitslag)
  // v18: een ritzege is overal 100 punten waard; de ereplaatsen lopen per soort rit anders af
  stagePointsByType: {
    F:  [100, 75, 58, 46, 37, 30, 24, 18, 13, 8],                                                  // sprint: top 10
    H:  [100, 80, 66, 56, 47, 40, 34, 28, 23, 19, 15, 12, 9, 6, 3],                                // heuvel: top 15
    C:  [100, 80, 66, 56, 47, 40, 34, 28, 23, 19, 15, 12, 9, 6, 3],                                // kasseien: top 15
    M:  [100, 80, 66, 56, 47, 40, 34, 28, 23, 19, 15, 12, 9, 6, 3],                                // bergen: top 15
    TT: [100, 75, 58, 46, 37, 30, 24, 18, 13, 8]                                                   // tijdrit: top 10
  },

  maxWorkTeams: 3,
  spread: { F: 30, H: 300, HU: 250, M: 700, MU: 900, C: 500, TT: 300, TTS: 60, TTL: 400, TTM: 450 }, // seconden verschil per 100% prestatieverschil
  formDrift: { keep: 0.6, step: 0.015 }, // vorm die over meerdere dagen schommelt (±3%)
  crisis: { below: 35, chance: 0.6, loss: 0.12 }, // crisis alleen door te lage stamina, in heuvels en bergen
  form: { superDay: 0.03, superBoost: 0.08, contender: { F: 0.08, H: 0.10, M: 0.12, C: 0.10, TT: 0.04 }, tau: 0.04 }, // dagvorm en gewogen loting in de finale
  breakThreat: 240,
  controlGap: 900,    // staat de dichtste vluchter binnen 15 minuten, dan controleert de ploeg van het geel het gat
  komThreatMargin: 25, // een vluchter met minder dan 25 bergpunten achterstand bedreigt de bollentrui   // de ploeg van het geel jaagt pas als een vluchter op minder dan 10 minuten staat (of als de kopman de rit wil)
  luck: { badDay: 0.025, puncture: { F: 0.01, H: 0.015, M: 0.01, C: 0.07, TT: 0.01 }, crash: { F: 0.012, H: 0.01, M: 0.008, C: 0.03, TT: 0.003 } },
  exhaustion: [[8, 0.35], [15, 0.10], [25, 0.03]], // opgavekans bij stamina onder deze grens
  attackPoints: true, // v5: aanvallen op een punt van het parcours (klim, afdaling, afstand) in plaats van een vast moment
  chasedGap: [20, 150], // v2: wordt de vlucht achtervolgd en haalt ze het toch, dan is de voorsprong klein (s)
  aiRest: 24, // v2: AI-renners onder deze stamina sparen zich (groupetto), behalve de kopman
  leaderEffort: 5,     // extra verbruik voor een kopman die vooraan finisht in heuvels en bergen
  // v21: verbruik gewogen met het terrein: kost x (1 + k x (1 - kracht op dit terrein / top van het peloton)); de groupetto voelt het half
  staminaFit: { k: { F: 0.25, H: 0.55, HU: 0.55, C: 0.7, M: 0.9, MU: 0.9, TT: 0.3, TTS: 0.25, TTL: 0.35, TTM: 0.7 }, grup: 0.4, min: 0.8, max: 1.4 },
  atkCostMult: 1.6,    // v21: aanvallen kost 60% meer
  isolation: { H: 0.08, M: 0.20, C: 0.05 }, // max. prestatieverlies voor een kopman zonder steun
  isolationNeed: 2.0,
  wheel: { share: 0.55, p: 0.55, posW: 0.8, minSpr: 0.75 }, // v8: wiel zoeken in een massasprint (v21: share 0.8 -> 0.55)
  sprintTrain: { per: 0.065, max: 0.15, compress: 0.5, box: { p: 0.5, perSupport: 0.17, min: 0.1, lo: 0.03, hi: 0.1 } }, // v21: een sprinttrein in een massasprint: tot 12% sneller (was 5%)
  vluchtMax: { F: 6, C: 10, H: 18, HU: 14, M: 26, MU: 22 },
  missFallback: { cost: 3 }, // v9
  gelBreak: 0.10,
  // v14: bergritten wegen zwaarder naarmate er meer en hogere cols in zitten (HC telt 3, cat 1 2,2 ...); van licht (puncheurs maken kans) tot zeer zwaar (klimmers met uithouding)
  ttSafe: true,
  climbShape: true,
  breakKnecht: { mult: 2.5 },
  // v17: tegenstanders niet laten wegrijden. Elke ploeg die een renner tegenhoudt, verkleint zijn kans (volgens de kracht van haar knechten op het terrein van de start); elke poging kost de laatste knecht in de rij kracht
  breakBlock: { base: 0.1, per: 0.15, max: 0.6, cost: 4, hard: 0.015, hardMax: 0.08 }, // v16: knechten in de vlucht, en knechten die werken voor een vluchter als die de vlucht mist // v15: lengte en steilte per klim tellen mee bij aanvallen en op de slotklim
  mountainHard: { w: { HC: 3, '1': 2.2, '2': 1.3, '3': 0.7, '4': 0.35 }, from: 3, span: 6 },
  gelKnecht: 0.6, // v12: een knecht met een gelletje geeft 60% meer steun (hij houdt het langer vol)
  shadow: { help: 0.6, cost: 0.02 }, // v12: schaduwkopman helpt zijn kopman in de finale (als 60% van een knecht) en neemt over als de kopman wegvalt
  guard: { ech: 0.15, crash: 0.1, loss: 0.15, max: 3 }, // v12: per knecht bij een beschermde kopman: minder kans op waaier/val, minder tijdverlies // v11: +10 procentpunt kans om mee te springen met een gelletje
  strengthBy: 'ev', // v10: verwachtingsfactor volgens ploegwaarde (teamValue), niet meer volgens de losse renners
  greenBreak: { chance: 0.2, minHil: 0.6 }, // v10: sprinters in een heuvelvlucht alleen als ze een beetje kunnen klimmen
  extraVlucht: { F: [0.25], C: [0.35], H: [0.5, 0.2], M: [0.8, 0.5, 0.25] }, // v9: kansen op extra vluchters per AI-ploeg // v8: hoeveel renners er hoogstens in de vlucht mogen
  isolationStamina: 0.4,                     // tot 40% extra staminaverbruik voor een kopman zonder steun (zelf gaten dichtrijden)
  leaderControl: 0.5,                        // aandeel kopwerk dat de ploeg van het geel ook zonder vlucht moet doen (heuvel, berg, kasseien)
  softCap: null, // bv { from: 0.9, factor: 0.5 }: toppers boven 0.9 tellen maar half zo hard door
  riderCap: { from: 1100, factor: 0.5 }, // v20: punten van één renner boven 1100 tellen maar half mee
  // v20: verwachtingsfactor op een gemeten verwachting: (gemiddelde verwachting / jouw verwachting)^alpha, begrensd tussen lo en hi
  expect: { sims: 40, alpha: 0.6, lo: 0.7, hi: 1.3 },
  komBreakawayLastClimb: true, // laatste klim zonder aankomst bergop: punten naar de vlucht als die vooruit blijft
  greenFinish: { F: [50, 30, 20, 18, 16, 14, 12, 10, 8, 7, 6, 5, 4, 3, 2], C: [30, 25, 22, 19, 17, 15, 13, 11, 9, 7, 6, 5, 4, 3, 2], H: [20, 16, 13, 10, 8, 6, 5, 4, 3, 2], M: [10, 8, 6, 5, 4, 3, 2, 1], TT: [20, 17, 15, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] }, // groene punten aan de finish: vooral voor de sprinters
  teamDaily: [25, 18, 14, 10, 6], // ploegenuitslag van de rit (3 beste tijden), niet in vlakke ritten
  bandSize: 20,       // renners in de eerste schijf (de toppers): precies één per ploeg
  bandSizeLater: null, // (optioneel) grotere schijven na ronde 1; getest: maakt de draft minder eerlijk
  orderMemory: 0,   // hoe sterk de plaats van de vorige ronde meetelt in de kiesvolgorde       // renners per schijf (20 worden gekozen, de rest schuift door)
  carryOver: false,   // niet-gekozen renners blijven beschikbaar in de volgende ronde
  bandOrder: 'dynamic', // 'dynamic' = wie de zwakste ploeg heeft (volgens ploegwaarde), kiest eerst; ook: 'positions', 'snake', 'random', 'rotate' // volgorde per ronde: 'dynamic' (zwakste ploeg tot nu toe kiest eerst), 'snake' (omkeren), 'random', 'rotate'
  draftMode: 'shuffle', // v6: iedereen kiest tegelijk uit een eigen set, daarna schuiven de sets door (vroeger 'band')
  shuffleSet: { top: 3, mid: 3, low: 2, jitter: 0.25, topPool: 1.5, noRepeat: true, midPool: 1.5, assign: 'balance' }, // per set: toppers, middenmoters, knechten; toeval op de waarde; uit hoeveel keer zoveel renners de lagen geloot worden
  // 'band' = één schijf per ronde (slang); 'stagger' = 8 schijfpakketten tegelijk rond, elk vanaf een andere plaats; 'pack' = doorschuifpakketten
  bandWindow: 40,    // schijf k kiest willekeurig 'teams' renners uit de rangen (k-1)*bandWindow+1 .. k*bandWindow
  stageMult: { F: 1, H: 1, M: 1, C: 1, TT: 1 }, // optionele extra weging per familie (standaard uit)
  courseLimits: { stages: 21, restAfter: [9, 15], F: [5, 8], H: [2, 4], HU: [1, 3], M: [2, 4], MU: [2, 4], C: [0, 2], TT: [1, 3], TTS: [0, 1], TTM: [0, 1] },
  daily: {
    gc: [10, 8, 7, 6, 5, 4, 4, 3, 2, 2],
    green: [8, 6, 5, 4, 3, 3, 2, 2, 1, 1],
    kom: [8, 6, 5, 4, 3, 3, 2, 2, 1, 1], // v18: zoals het groen
    combativity: { F: 20, H: 25, M: 40, C: 25, TT: 0 }
  },
  final: {
    gc: [500, 400, 320, 260, 210, 170, 140, 110, 90, 70], // v18: het geel weegt het zwaarst
    green: [300, 220, 170, 130, 100, 80, 60, 45, 30, 20],
    kom: [300, 220, 170, 130, 100, 80, 60, 45, 30, 20],
    superCombatif: 100,
    team: [400, 300, 240, 180, 120]
  },
  // stamina-verbruik per profiel
  cost: {
    F:  { prot: 10, knecht: 8,  control: 40, vlucht: 18, vrij: 12, shadow: 10, grup: 5 },
    H:  { prot: 14, knecht: 12, control: 50, vlucht: 22, vrij: 16, shadow: 14, grup: 7 },
    M:  { prot: 18, knecht: 14, control: 60, vlucht: 26, vrij: 20, shadow: 18, grup: 8 },
    C:  { prot: 16, knecht: 14, control: 50, vlucht: 22, vrij: 18, shadow: 16, grup: 8 },
    TT: { prot: 12, knecht: 6,  control: 0,  vlucht: 0,  vrij: 12, shadow: 12, grup: 6 }
  },
  knechtWeights: [1.0, 0.7, 0.5, 0.3, 0.2],
  maxProtReduction: 0.30,
  finaleBonusPerSupport: 0.015, maxFinaleBonus: 0.05,
  recoveryNight: 8, recoveryRestDay: 20, recoveryStatMax: 4,
  gel: { perTeam: 8, boost: 0.04 },
  // tactiek: blad-steen-schaar in de finale. vroeg > wacht > slot > vroeg; afdaling = gok
  // aanvallen: een kopman valt aan op een gekozen moment; wie hem op zijn reactielijst heeft, springt mee als hij kan
  attack: { window: 0.25, gain: { eerste: 0.07, voorlaatste: 0.05, slot: 0.035, laatste: 0.025 }, fail: { eerste: 0.035, voorlaatste: 0.02, slot: 0.01, laatste: 0.005 },
    base: { eerste: 0.25, voorlaatste: 0.4, slot: 0.5, laatste: 0.45 }, cost: { eerste: 6, voorlaatste: 4, slot: 2, laatste: 1 }, react: 3, satellite: 0.12, exp: 8,
    famScale: { F: 0.5, H: 1, HU: 0.9, M: 1.2, MU: 1.1, C: 0.9 } },
  // koershardheid: hoe meer ploegen het hard maken, hoe zwaarder de rit voor iedereen
  hardness: { base: 0.7, tempo: 0.05, hard_laat: 0.08, hard_vroeg: 0.14, max: 1.35, work: { tempo: 0.25, hard_laat: 0.4, hard_vroeg: 0.6 } },
  letReward: 0.7,
  handicap: { perSd: 0, max: 0, from: 1.5 }, // v19: geen verwachtingsfactor meer; het renner-plafond houdt de balans // v13: alleen een ploeg die duidelijk sterker is dan de rest (meer dan 1,5 standaardafwijking) krijgt een straf; de rest ×1,00
  handicapOld: { perSd: 0.06, max: 0.12 }, // verwachtingsfactor op de managerpunten: per standaardafwijking boven (onder) het gemiddelde 6% minder (meer), hoogstens 12%
  chem: 0.12, // ploegchemie: een knecht uit dezelfde echte ploeg als zijn kopman helpt 12% beter protCost: { F: 5, H: 8, M: 10, C: 9, TT: 6 },
  weather: { wind: { F: 0.25, H: 0.12, C: 0.15 }, rain: 0.15, echelonChance: 0.7 },
  echelon: { caught: 0.35, caughtFront: 0.07, gap: [30, 150], frontCost: 3 },
  tyres: { veilig: { punct: 0.4, perf: 0.994 }, snel: { punct: 1.6, perf: 1.012 } },
  speculate: 0.3, workFatigue: 0.03,
  rest: { rust: { rec: 1 }, verken: { rec: 0.6, boost: 0.03 }, aanval: { rec: 0.6, boost: 0.35 } },
  vluchtBase: { F: 0.03, H: 0.24, HU: 0.17, M: 0.18, MU: 0.13, C: 0.09, TT: 0, TTS: 0, TTL: 0, TTM: 0 }, // v9: afgesteld op echte grote rondes (vlak 2%, heuvels ~43%, bergen ~47%)
  timeLimitPct: { F: 0.08, H: 0.12, M: 0.15, C: 0.12, TT: 0.25 },
  grupettoRisk: { F: 0.005, H: 0.015, M: 0.03, C: 0.015, TT: 0.005 },
  crashRisk: { F: 0.003, H: 0.003, M: 0.003, C: 0.008, TT: 0.001 },
  noise: 0.06
};

const DEFAULT_COURSE = [
  'H', 'F', 'F', 'C', 'TT', 'H', 'M', 'F', 'M', 'REST',
  'F', 'H', 'M', 'F', 'M', 'H', 'REST', 'TT', 'M', 'F', 'M', 'H', 'F'
];
const PROFILE_NAME = { F: 'Vlak', H: 'Heuvel', M: 'Berg', C: 'Kasseien', TT: 'Tijdrit' };
const STRATEGIES = ['gc', 'green', 'kom', 'stages', 'mixed'];
const STRATEGY_NAME = { gc: 'Geel', green: 'Groen', kom: 'Bollen + vlucht', stages: 'Etappejagen', mixed: 'Mix' };
const CATS = ['GC', 'CLS', 'TT', 'HIL', 'CLB', 'SPR'];

// ---------- hulpfuncties ----------
function makeRng(seed) {
  let s = seed >>> 0;
  return () => { s += 0x6D2B79F5; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function gauss(rng) { let u = 0, v = 0; while (u === 0) u = rng(); v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
// standaard reactielijst van de AI: klassementsrenners dichtbij, of sprinters dichtbij in groen
function defaultReact(r, state, p) {
  const all = state.teams.flatMap(t => t.riders.filter(x => !x.out && x.teamIdx !== r.teamIdx));
  const set = new Set();
  if (p === 'F') { all.filter(x => x.st.SPR > 0.8 && Math.abs(x.green - r.green) < 60).forEach(x => set.add(x.id)); return set; }
  const lim = r.plan.role === 'kopman' ? 240 : 90;
  all.filter(x => Math.abs(x.gcTime - r.gcTime) < lim && (state.gcTop && state.gcTop.size ? state.gcTop.has(x.id) : x.st.GC > 0.85)).forEach(x => set.add(x.id));
  return set;
}
function pickW(w, rng) { const e = Object.entries(w), sum = e.reduce((a, x) => a + x[1], 0); let x = rng() * sum; for (const [k, v] of e) { if ((x -= v) <= 0) return k; } return e[e.length - 1][0]; }
function shuffle(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------- renners voorbereiden ----------
function prepareRiders(raw) {
  const riders = raw.filter(r => r.team !== 'Legends').map(r => ({ id: r.id, name: r.name, realTeam: r.team, types: r.types, raw: r.s.slice(), d: r.d || null, nat: r.nat || null, age: r.age || null, ev: r.ev ?? null }));
  // normaliseer elke stat op het 95e percentiel -> ~1.0 voor toppers
  const norm = [];
  for (let i = 0; i < 6; i++) {
    const v = riders.map(r => r.raw[i]).sort((a, b) => a - b);
    norm[i] = v[Math.floor(v.length * 0.95)];
  }
  // percentielrang per stat (specialisatie)
  const pct = riders.map(() => []);
  for (let i = 0; i < 6; i++) {
    const order = riders.map((r, k) => [r.raw[i], k]).sort((a, b) => a[0] - b[0]);
    // gelijke waarden krijgen dezelfde (gemiddelde) rang, zodat de volgorde in de lijst niets uitmaakt
    for (let a = 0; a < order.length;) { let b = a; while (b + 1 < order.length && order[b + 1][0] === order[a][0]) b++; for (let j = a; j <= b; j++) pct[order[j][1]][i] = ((a + b) / 2) / (riders.length - 1); a = b + 1; }
  }
  // v3: genormaliseerde cijfers zonder rek (voor knechten)
  if (riders.length && riders[0].d) {
    const un = (c, r) => c === 'TT' ? 25 + 0.75 * r.d[c] : r.d[c], n95 = {};
    CATS.forEach(c => { const v = riders.map(r => un(c, r)).sort((a, b) => a - b); n95[c] = v[Math.floor(v.length * 0.95)]; });
    riders.forEach(r => { r.ust = {}; CATS.forEach(c => r.ust[c] = un(c, r) / n95[c]); });
  }
  riders.forEach((r, k) => {
    r.st = {}; CATS.forEach((c, i) => { const x = r.raw[i] / norm[i]; const cap = DEFAULT_CONFIG.softCap; r.st[c] = cap && x > cap.from ? cap.from + (x - cap.from) * cap.factor : x; });
    let best = 0; for (let i = 1; i < 6; i++) if (pct[k][i] > pct[k][best]) best = i;
    r.cat = CATS[best];
    // spelwaarde: beste specialiteit + bonus voor een tweede en derde sterke stat (allrounders)
    const ps = pct[k].slice().sort((a, b) => b - a);
    r.spec = ps[0] + 0.35 * ps[1] + 0.15 * ps[2] + 0.15 * r.st[r.cat];
    r.pct = {}; CATS.forEach((c, i) => { r.pct[c] = r.d ? r.d[c] : Math.round(pct[k][i] * 99); }); // CyclingOracle-score (20-100), of vroeger: beter dan x% van het peloton
    delete r.d;
    r.rec = clamp(0.25 + 0.75 * pct[k][0], 0, 1); // v3: recuperatie volgens de rang in uithouding (de beste 1, de mediaan ongeveer 0,6)
  });
  return riders;
}

// ---------- parcours ----------
const FAM = { F: 'F', H: 'H', HU: 'H', M: 'M', MU: 'M', C: 'C', TT: 'TT', TTS: 'TT', TTL: 'TT', TTM: 'TT' };
const SUB_NAME = { F: 'Vlak', H: 'Heuvelrit', HU: 'Heuvelaankomst', M: 'Bergrit', MU: 'Bergaankomst', C: 'Kasseien', TT: 'Tijdrit', TTS: 'Korte tijdrit', TTL: 'Lange tijdrit', TTM: 'Klimtijdrit' };
const SUB_KM = { F: [170, 225], H: [160, 205], HU: [150, 195], M: [150, 195], MU: [135, 185], C: [150, 185], TT: [30, 45], TTS: [7, 15], TTL: [30, 48], TTM: [15, 26] };
function randInt(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }
function generateCourse(cfg, rng) {
  const L = cfg.courseLimits, n = L.stages;
  const keys = ['F', 'H', 'HU', 'M', 'MU', 'C'];
  const cnt = {}; keys.forEach(k => cnt[k] = randInt(rng, L[k][0], L[k][1]));
  const tt = randInt(rng, L.TT[0], L.TT[1]);
  const tts = []; let nS = 0, nM = 0;
  for (let i = 0; i < tt; i++) {
    const opts = ['TTL']; if (nS < L.TTS[1]) opts.push('TTS'); if (nM < L.TTM[1]) opts.push('TTM');
    const k = opts[Math.floor(rng() * opts.length)]; if (k === 'TTS') nS++; if (k === 'TTM') nM++; tts.push(k);
  }
  let sum = () => keys.reduce((a, k) => a + cnt[k], 0) + tts.length;
  let guard = 0;
  while (sum() < n && guard++ < 200) { const k = ['F', 'F', 'H', 'HU', 'M', 'MU'][Math.floor(rng() * 6)]; if (cnt[k] < L[k][1]) cnt[k]++; }
  while (sum() > n && guard++ < 400) { const k = keys[Math.floor(rng() * keys.length)]; if (cnt[k] > L[k][0]) cnt[k]--; }
  while (sum() < n) cnt.F++;
  // volgorde: vlak en kasseien vroeg, bergen later, laatste rit vlak
  const pos = { F: [0.4, 0.45], H: [0.35, 0.35], HU: [0.4, 0.35], M: [0.62, 0.3], MU: [0.66, 0.3], C: [0.18, 0.12], TTS: [0.0, 0.08], TTL: [0.55, 0.45], TTM: [0.85, 0.12] };
  const items = [];
  keys.forEach(k => { for (let i = 0; i < cnt[k]; i++) items.push(k); });
  items.push(...tts);
  const keyed = items.map(k => ({ k, v: pos[k][0] + (rng() - 0.5) * 2 * pos[k][1] })).sort((a, b) => a.v - b.v).map(x => x.k);
  if (keyed.includes('F') && keyed[keyed.length - 1] !== 'F' && rng() < 0.8) { const i = keyed.lastIndexOf('F'); keyed.splice(i, 1); keyed.push('F'); }
  for (let i = 0; i < 3; i++) if (FAM[keyed[i]] === 'M') { const j = keyed.findIndex((x, q) => q > 3 && FAM[x] !== 'M'); if (j > 0) [keyed[i], keyed[j]] = [keyed[j], keyed[i]]; }
  // een korte openingstijdrit is altijd de proloog: rit 1
  const ti = keyed.indexOf('TTS'); if (ti > 0) { keyed.splice(ti, 1); keyed.unshift('TTS'); }
  // regels: max 3 vlakke ritten na elkaar, een heuvel/kasseirit in de eerste 5, eerste bergrit uiterlijk rit 8
  const isM = x => FAM[x] === 'M' && x !== 'TTM', swap = (i, j) => { [keyed[i], keyed[j]] = [keyed[j], keyed[i]]; };
  for (let it = 0; it < 30; it++) {
    let changed = false;
    if (!keyed.slice(0, 5).some(x => x === 'H' || x === 'HU' || x === 'C')) { const j = keyed.findIndex((x, q) => q >= 5 && (x === 'H' || x === 'HU' || x === 'C')); const i = keyed.slice(0, 5).lastIndexOf('F'); if (j > 0 && i >= 0) { swap(i, j); changed = true; } }
    if (!keyed.slice(0, 8).some(isM)) { const j = keyed.findIndex((x, q) => q >= 8 && isM(x)); const i = [7, 6, 5].find(q => !isM(keyed[q]) && keyed[q] !== 'TTS'); if (j > 0 && i !== undefined) { swap(i, j); changed = true; } }
    for (let i = 0; i + 3 < keyed.length; i++) if (keyed.slice(i, i + 4).every(x => x === 'F')) { const j = keyed.findIndex((x, q) => (q < i - 1 || q > i + 4) && x !== 'F' && !isM(x) && x !== 'TTS' && q < keyed.length - 1); if (j >= 0) { swap(i + 2, j); changed = true; break; } }
    // laatste week: hoogstens 3 bergritten (bergtijdrit inbegrepen) in ritten 16-20, zoals in een echte grote ronde
    const lastWk = [15, 16, 17, 18, 19].filter(q => q < keyed.length - 1), mtn = x => FAM[x] === 'M';
    if (lastWk.filter(q => mtn(keyed[q])).length > 3) { const i = lastWk.filter(q => isM(keyed[q])).pop(), j = [14, 13, 12, 11, 10, 9].find(q => !mtn(keyed[q]) && keyed[q] !== 'TTS'); if (i !== undefined && j !== undefined) { swap(i, j); changed = true; } }
    if (!changed) break;
  }
  // details: afstand, beklimmingen, hoogteprofiel
  const stages = keyed.map(type => stageDetail(type, rng));
  if (cfg.climbShape) stages.forEach(climbShapes); // v15: lengte en stijging per klim
  const out = [];
  stages.forEach((s, i) => { out.push(s); if (L.restAfter.includes(i + 1)) out.push({ type: 'REST' }); });
  return out;
}
function stageDetail(type, rng) {
  const [a, b] = SUB_KM[type]; const km = randInt(rng, a, b);
  const N = 40, h = new Array(N).fill(0).map((_, i) => 40 + 15 * Math.sin(i / 5 + rng() * 6) * 0.3 + rng() * 6);
  const bump = (center, width, height) => { for (let i = 0; i < N; i++) { const d = (i - center) / width; if (Math.abs(d) < 1) h[i] += height * (1 - d * d); } };
  let climbs = [];
  const centers = [];
  if (type === 'M' || type === 'MU') {
    // aantal beklimmingen volgens de afstand (ongeveer één per 45 km), en hoogstens 2 (korte rit) of 3 zware cols (HC of cat 1)
    const nc = clamp(Math.round(km / 45 + rng() * 1.3 - 0.5), 2, 5);
    let big = 0; const maxBig = km < 160 ? 2 : 3;
    for (let c = 0; c < nc; c++) {
      const last = c === nc - 1;
      const center = last && type === 'MU' ? N - 1 : Math.round((c + 1) * (N - (type === 'MU' ? 2 : 6)) / (nc + (type === 'MU' ? 0 : 0.6)));
      let cat;
      if (last) cat = rng() < 0.4 ? 'HC' : '1';
      else { const room = big < maxBig - 1; cat = pickW(room ? { '1': 0.3, '2': 0.35, '3': 0.25, '4': 0.1 } : { '2': 0.45, '3': 0.4, '4': 0.15 }, rng); }
      if (cat === 'HC' || cat === '1') big++;
      const height = { HC: 180, '1': 140, '2': 95, '3': 60, '4': 40 }[cat] * (0.85 + rng() * 0.3);
      bump(center, randInt(rng, 3, 5), height); climbs.push(cat); centers.push(center);
    }
  } else if (type === 'H' || type === 'HU') {
    const nc = randInt(rng, 3, 6);
    for (let c = 0; c < nc; c++) { const center = type === 'HU' && c === nc - 1 ? N - 1 : randInt(rng, 3, N - (type === 'HU' ? 4 : 5)); bump(center, randInt(rng, 2, 3), 35 + rng() * 40); climbs.push(rng() < 0.4 ? '3' : '4'); centers.push(center); }
  } else if (type === 'TTM') { for (let i = 0; i < N; i++) h[i] += i * 4.5; climbs = ['1']; centers.push(N - 1);
  } else if (type === 'C') { climbs = []; }
  const min = Math.min(...h); const prof = h.map(v => Math.round(v - min + 5));
  const finish = { F: 'massasprint verwacht', H: 'heuvelachtig, finish vlak', HU: 'finish op een steile helling', M: 'afdaling naar de finish', MU: 'aankomst bergop', C: 'kasseistroken in de finale', TT: 'individueel', TTS: 'kort en explosief', TTL: 'lang, voor pure tijdrijders', TTM: 'eindigt bergop' }[type];
  const cobbles = type === 'C' ? randInt(rng, 6, 14) : 0;
  // beklimmingen in volgorde van het parcours, met de kilometer van de top
  const ord = centers.map((c, i) => [c, climbs[i]]).sort((a, b) => a[0] - b[0]);
  climbs = ord.map(x => x[1]);
  const climbKm = ord.map(x => Math.round(x[0] / (N - 1) * km));
  // tussensprint: op het laagste punt tussen 30% en 70% van de rit
  let lo = Math.floor(N * 0.3); for (let i = lo; i <= Math.floor(N * 0.7); i++) if (prof[i] < prof[lo]) lo = i;
  const sprintKm = Math.round(lo / (N - 1) * km);
  return { type, km, climbs, climbKm, sprintKm, profile: prof, finish, cobbles };
}
function courseWeights(course) {
  const c = {}; course.forEach(s => { if (s.type !== 'REST') c[s.type] = (c[s.type] || 0) + 1; });
  const g = k => c[k] || 0;
  const mnt = g('M') + g('MU') + g('TTM'), hil = g('H') + g('HU');
  return {
    SPR: 0.55 + 0.45 * g('F') / 6, CLB: 0.55 + 0.45 * mnt / 6, GC: 0.6 + 0.4 * (mnt + g('TTL')) / 7,
    HIL: 0.55 + 0.45 * hil / 4, CLS: 0.55 + 0.45 * (2 * g('C') + g('H')) / 4, TT: 0.55 + 0.45 * (g('TTL') + 0.6 * g('TTS')) / 2
  };
}
const courseSummary = course => { const c = {}; course.forEach(s => { if (s.type !== 'REST') c[s.type] = (c[s.type] || 0) + 1; }); return c; };

// hoeveel een knecht waard is voor zijn kopman op dit terrein: een klein deel werk op het vlakke kan iedereen,
// de rest hangt af van zijn stats voor dit terrein (een sprinter die bergop meekan, helpt nog wat)
// v3: de waarde van een knecht rekent met de niet-uitvergrote cijfers (de rek boven 70 is er voor de toppers, niet om knechten zwakker te maken)
function knechtValue(h, sub) { return 0.15 + 0.85 * clamp((basePerf(h.ust ? { st: h.ust } : h, sub) - 0.4) / 0.55, 0, 1); }
// prestatie per etappetype (zonder stamina/ruis)
// hoe heuvelachtig een heuvelrit is (0 = een paar heuveltjes, 1 = veel stevige hellingen), uit de beklimmingen van het parcours
let TERRAIN = 0.5, MTERRAIN = null, FCHAR = null; // v15: FCHAR = karakter van de laatste klim van een bergrit // v14: MTERRAIN = hoe zwaar een bergrit is (0 = licht, 1 = zeer zwaar)
// v17: op welk terrein ontstaat de vlucht (de eerste 40 km)? vlak, heuvels of een col
function startTerrain(detail) {
  if (!detail || !detail.climbs || !detail.climbKm) return 'vlak';
  const early = detail.climbs.filter((c, i) => detail.climbKm[i] <= 40);
  return early.some(c => c === 'HC' || c === '1' || c === '2') ? 'col' : early.length ? 'heuvel' : 'vlak';
}
// hoe goed een renner wegrijdt (of een ander tegenhoudt) op dat terrein
function breakAbility(r, ter) {
  const s = r.st;
  return ter === 'col' ? 0.55 * s.CLB + 0.3 * s.HIL + 0.15 * s.GC : ter === 'heuvel' ? 0.2 * s.CLS + 0.5 * s.HIL + 0.15 * s.TT + 0.15 * s.CLB : rouleur(r);
}
// v17: welke tegenstanders een AI-ploeg niet laat wegrijden: die van haar eigen truien en, met klassementsambities, de naaste rivalen
function aiBlockList(t, state, p, all) {
  const mine = id => state.byId[id] && state.byId[id].teamIdx === t.idx, alive = all.filter(r => !r.out && r.teamIdx !== t.idx), out = new Set();
  const gc = all.filter(r => !r.out).sort((a, b) => a.gcTime - b.gcTime), lead = gc[0];
  if (lead && (mine(lead.id) || (t.goals && t.goals.gc))) { const ref = (gc.find(r => r.teamIdx === t.idx) || lead).gcTime; alive.filter(r => gc.indexOf(r) < 10 && r.gcTime - ref < 180).forEach(r => out.add(r.id)); }
  const gr = all.filter(r => !r.out).sort((a, b) => b.green - a.green)[0];
  if (gr && mine(gr.id) && p !== 'M') alive.filter(r => r.green > 0 && gr.green - r.green < 40).forEach(r => out.add(r.id));
  const km = all.filter(r => !r.out).sort((a, b) => b.kom - a.kom)[0];
  if (km && mine(km.id) && km.kom > 0 && (p === 'M' || p === 'H')) alive.filter(r => r.kom > 0 && km.kom - r.kom < 25).forEach(r => out.add(r.id));
  return out;
}
function hillyOf(detail) {
  if (!detail || !detail.climbs) return 0.5;
  const w = { HC: 3, '1': 2.5, '2': 1.8, '3': 1, '4': 0.5 };
  return clamp((detail.climbs.reduce((a, c) => a + (w[c] || 0.5), 0) - 1.5) / 4, 0, 1);
}
// v14: zwaarte van een bergrit uit het aantal cols en hun categorie (dezelfde gegevens waaruit de hoogtemeters komen)
function mountainOf(detail, cfg) {
  if (!cfg || !cfg.mountainHard) return null; // uit: de oude vaste verhouding
  if (!detail || !detail.climbs) return 0.5;
  const w = cfg.mountainHard.w, sum = detail.climbs.reduce((a, c) => a + (w[c] || 0.3), 0);
  return clamp((sum - cfg.mountainHard.from) / cfg.mountainHard.span, 0, 1);
}
function basePerf(r, sub) {
  const v = basePerf0(r, sub);
  if (FCHAR && (sub === 'M' || sub === 'MU')) return v + (charStrength(r.st, FCHAR) - v) * (sub === 'MU' ? 0.45 : 0.25) * Math.abs(FCHAR); // v15: de slotklim (bij een afdaling naar de finish wat minder)
  return v;
}
function basePerf0(r, sub) {
  const s = r.st;
  switch (sub) {
    case 'F': return 0.85 * s.SPR + 0.15 * s.CLS;
    case 'H': { // heuvelrit met vlakke finish: licht profiel = hardrijders en snelle mannen, zwaar profiel = puncheurs
      const flat = 0.35 * s.CLS + 0.3 * s.SPR + 0.2 * s.HIL + 0.15 * s.TT, steep = 0.6 * s.HIL + 0.15 * s.CLB + 0.1 * s.GC + 0.15 * s.SPR;
      return flat + (steep - flat) * TERRAIN;
    }
    case 'HU': return 0.6 * s.HIL + 0.25 * s.CLB + 0.15 * s.GC;
    case 'M': if (MTERRAIN != null) { const lite = 0.38 * s.CLB + 0.22 * s.GC + 0.32 * s.HIL + 0.08 * s.CLS, hard = 0.62 * s.CLB + 0.38 * s.GC; return lite + (hard - lite) * MTERRAIN; } // v14: licht = ook puncheurs, zwaar = klimmers met uithouding
      return 0.55 * s.CLB + 0.35 * s.GC + 0.1 * s.HIL;
    case 'MU': if (MTERRAIN != null) { const lite = 0.55 * s.CLB + 0.22 * s.GC + 0.23 * s.HIL, hard = 0.68 * s.CLB + 0.32 * s.GC; return lite + (hard - lite) * MTERRAIN; }
      return 0.65 * s.CLB + 0.35 * s.GC;
    case 'C': return 0.75 * s.CLS + 0.15 * s.HIL + 0.1 * s.SPR;
    case 'TTS': return 0.6 * s.TT + 0.25 * s.CLS + 0.15 * s.SPR;
    case 'TTM': return 0.5 * s.CLB + 0.3 * s.GC + 0.2 * s.TT;
    default: return 0.75 * s.TT + 0.25 * s.GC; // TTL / TT
  }
}
const rouleur = r => 0.4 * r.st.CLS + 0.3 * r.st.HIL + 0.3 * r.st.TT;
function staminaMult(st) {
  if (st >= 70) return 1;
  if (st >= 30) return 1 - 0.15 * (70 - st) / 40;
  return 0.85 - 0.20 * (30 - st) / 30;
}

// ---------- draft met doorschuifpakketten ----------
const NEEDS = {
  gc:     { GC: 1, CLB: 3, SPR: 1, TT: 1, HIL: 1, CLS: 1 }, // kopman + klimknechten, maar ook een sprinter mee
  green:  { SPR: 2, CLS: 2, HIL: 1, CLB: 1, GC: 1 },
  kom:    { CLB: 3, GC: 1, HIL: 1, SPR: 1, CLS: 1, TT: 1 },
  stages: { HIL: 2, SPR: 1, CLS: 2, CLB: 2, TT: 1 },
  mixed:  { GC: 1, SPR: 1, CLB: 3, CLS: 2, HIL: 1 }
};
// Waarde van een (gedeeltelijke) ploeg: een kopman, een sprinter, twee etappejagers en steun.
// Kwaliteit telt convex: een toprenner is veel meer waard dan een middelmatige.
const conv = x => Math.pow(Math.max(0, x - 0.55), 1.8);
function rosterValue(roster, cw, pref, chem = 0.12) {
  if (!roster.length) return 0;
  const w = cw || { SPR: 1, CLB: 1, GC: 1, HIL: 1, CLS: 1, TT: 1 };
  const bias = { gc: { GC: 1.15 }, green: { SPR: 1.15 }, kom: { CLB: 1.15 }, stages: { HIL: 1.1, CLS: 1.1 }, mixed: {} }[pref] || {};
  const b = k => bias[k] || 1;
  const gcS = r => conv(r.st.GC * 0.6 + r.st.CLB * 0.4) * w.GC * b('GC');
  const spS = r => conv(r.st.SPR) * w.SPR * b('SPR');
  const leader = roster.slice().sort((x, y) => gcS(y) - gcS(x))[0];
  const sprinter = roster.slice().sort((x, y) => spS(y) - spS(x))[0];
  let v = gcS(leader) + spS(sprinter) * (sprinter === leader ? 0 : 1);
  const rest = roster.filter(r => r !== leader && r !== sprinter);
  const hunt = r => Math.max(conv(r.st.HIL) * w.HIL * b('HIL'), conv(r.st.CLS) * w.CLS * b('CLS'), conv(r.st.TT) * w.TT, conv(r.st.CLB) * w.CLB * b('CLB') * 0.8);
  const h = rest.map(hunt).sort((x, y) => y - x);
  v += 0.6 * (h[0] || 0) + 0.35 * (h[1] || 0);
  // steun: klimknechten voor een kopman, treinrenners voor een sprinter (alleen als die kopman/sprinter iets waard is)
  const mate = (r, lead) => lead && r.realTeam && r.realTeam === lead.realTeam ? 1 + chem : 1; // ploegchemie
  const cl = rest.map(r => r.st.CLB * mate(r, leader)).sort((x, y) => y - x).slice(0, 3).reduce((a, c) => a + c, 0);
  const tr = rest.map(r => (r.st.SPR + r.st.CLS) / 2 * mate(r, sprinter)).sort((x, y) => y - x).slice(0, 2).reduce((a, c) => a + c, 0);
  v += 0.06 * cl * Math.min(1, gcS(leader) * 6) + 0.03 * tr * Math.min(1, spS(sprinter) * 6);
  return v;
}


// ploegsterkte voor de kiesvolgorde: je beste renners, wat hun type ook is, gewogen naar het parcours (geen vaste vakjes)
function teamStrength(roster, cw) {
  const w = cw || { SPR: 1, CLB: 1, GC: 1, HIL: 1, CLS: 1, TT: 1 };
  // klassement en sprint leveren de meeste punten op, etappejagers minder; daarom tellen die laatste voor de helft (getest op de balans per kiesplaats)
  const val = r => Math.max(conv(r.st.GC * 0.6 + r.st.CLB * 0.4) * w.GC, conv(r.st.SPR) * w.SPR, 0.5 * Math.max(conv(r.st.HIL) * w.HIL, conv(r.st.CLS) * w.CLS, conv(r.st.TT) * w.TT, conv(r.st.CLB) * w.CLB));
  const W = [1, 1, 0.6, 0.35, 0.2, 0.1, 0.05, 0.05];
  return roster.map(val).sort((a, b) => b - a).reduce((a, v, i) => a + v * (W[i] || 0.1), 0);
}


// ---------- v5: aanvallen op een gekozen punt van het parcours ----------
// afstelling van de aanvalskans (zie test: elke keuze moet voor iemand de beste zijn)
const ATK_MODEL = { k: 7, far: 110, chase: 0.4, base: 0.2, punch: -0.3, ref: 3, free: 0.8, g0: 0.02 };
const CLIMB_LEN = { HC: 14, '1': 10, '2': 6, '3': 4, '4': 2 };
// v15: elke klim krijgt een lengte en een gemiddeld stijgingspercentage. Per categorie ligt het hoogteverschil ongeveer vast;
// een korte klim is dus steil (explosieve klimmers), een lange klim minder steil maar lang (diesels met uithouding).
const SHAPE = { HC: [1300, 17], '1': [900, 12.5], '2': [520, 8.5], '3': [290, 5.5], '4': [160, 3.2] };
function climbShapes(d) {
  if (!d.climbs || !d.climbs.length) return;
  let seed = (d.km * 7 + (d.profile || []).reduce((a, v, i) => a + v * (i + 3), 0)) % 233280;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  d.climbLen = []; d.climbGrad = [];
  d.climbs.forEach(cat => {
    const [rise0, len0] = SHAPE[cat] || SHAPE['4'], rise = rise0 * (0.92 + rnd() * 0.16);
    let len = len0 * (0.72 + rnd() * 0.68);
    const grad = clamp(rise / (len * 10), 3.8, 11.5); len = rise / (grad * 10);
    d.climbLen.push(Math.round(len * 10) / 10); d.climbGrad.push(Math.round(grad * 10) / 10);
  });
}
// karakter van klim i: +1 = kort en steil (kracht en punch), -1 = lang (uithouding), 0 = gewoon; null als het parcours geen vormen heeft
function climbChar(d, i) {
  if (!d || !d.climbLen || d.climbLen[i] == null) return null;
  const cat = d.climbs[i]; if (cat === '3' || cat === '4') return null; // heuvels: daar beslist het terrein van de rit al
  const [rise0, len0] = SHAPE[cat], typ = rise0 / (len0 * 10), len = d.climbLen[i], grad = d.climbGrad[i];
  return clamp(0.5 * clamp((grad - typ) / 2, -1, 1) + 0.5 * clamp((len0 - len) / (len0 * 0.35), -1, 1), -1, 1);
}
// hoe goed een renner past op een klim met dit karakter (bovenop wat het terrein al vraagt)
function charStrength(s, ch) { return ch > 0 ? 0.4 * s.CLB + 0.3 * s.HIL + 0.15 * s.CLS + 0.15 * s.SPR : 0.55 * s.CLB + 0.45 * s.GC; }
const CLIMB_W = { HC: 3, '1': 2.2, '2': 1.4, '3': 0.8, '4': 0.4 };
const CAT_TXT = c => c === 'HC' ? 'klim buiten categorie' : 'klim van ' + c + (c === '1' ? 'e' : 'e') + ' categorie';
// de mogelijke aanvalspunten van een rit, met de kilometer waar de aanval valt
function attackPoints(detail) {
  const km = (detail && detail.km) || 180, fam = FAM[detail && detail.type] || 'H';
  if (fam === 'TT') return [];
  if (fam === 'F') return [{ id: 'geen', kind: 'geen', at: km }, { id: 'slot', kind: 'sprint', at: km - 1 }, { id: 'laatste', kind: 'laatste', at: km - 2 }];
  const cl = ((detail && detail.climbKm) || []).map((k, i) => ({ k: Math.min(k, km), cat: detail.climbs[i], i })).sort((a, b) => a.k - b.k);
  const pts = [{ id: 'geen', kind: 'geen', at: km }];
  cl.forEach((c, i) => {
    const fin = c.k >= km - 1, start = Math.max(0, c.k - CLIMB_LEN[c.cat]);
    pts.push({ id: 'c' + i, kind: fin ? 'fin' : 'climb', at: Math.round((start + c.k) / 2), cat: c.cat, top: c.k, fin, ch: climbChar(detail, c.i) });
    if (!fin && c.cat !== '4') { const nx = cl[i + 1] ? cl[i + 1].k - CLIMB_LEN[cl[i + 1].cat] : km; if (nx - c.k > 6) pts.push({ id: 'd' + i, kind: 'descent', at: Math.round(c.k + Math.min(6, (nx - c.k) / 3)), cat: c.cat, top: c.k }); }
  });
  if (!cl.length) [60, 30, 12].filter(d => d < km - 10).forEach(d => pts.push({ id: 'v' + d, kind: 'flat', at: km - d }));
  pts.push({ id: 'laatste', kind: 'laatste', at: km - 2 });
  return pts;
}
// oude keuzes (v4 en vroeger) omzetten naar een punt
function legacyAtk(detail, id) {
  if (!id || id === 'vrij' || /^[cdv]\d+$/.test(id) || ['geen', 'laatste', 'slot'].includes(id) && FAM[detail && detail.type] === 'F') return id;
  const pts = attackPoints(detail).filter(x => x.kind === 'climb' || x.kind === 'fin' || x.kind === 'flat');
  if (!pts.length) return id === 'slot' ? 'laatste' : id === 'geen' || id === 'laatste' ? id : 'geen';
  if (id === 'eerste') return pts[0].id;
  if (id === 'voorlaatste') return (pts[pts.length - 2] || pts[0]).id;
  if (id === 'slot') return pts[pts.length - 1].id;
  return id;
}
// wat er tussen het aanvalspunt en de meet nog komt
function remainingTerrain(detail, at, to) {
  const km = to != null ? to : (detail && detail.km) || 180;
  let diff = 0, climbKm = 0, mtn = 0;
  ((detail && detail.climbKm) || []).forEach((k, i) => {
    const cat = detail.climbs[i], len = CLIMB_LEN[cat], start = k - len;
    if (k <= at || start >= km) return;
    const frac = (Math.min(k, km) - Math.max(at, start)) / len;
    diff += CLIMB_W[cat] * frac; climbKm += len * frac; mtn += CLIMB_W[cat] * frac * (cat === 'HC' || cat === '1' ? 1 : cat === '2' ? 0.5 : 0);
  });
  const R = Math.max(1, km - at), flat = Math.max(0, R - climbKm);
  return { R, diff, flat, climbShare: diff / (diff + flat / 25 + 1e-9), mtnShare: diff ? mtn / diff : 0 };
}
// hoe sterk een renner is voor wat er nog komt
function attackStrength(r, ter, kind, ch) {
  const s = r.st;
  if (kind === 'laatste') return 0.6 * s.HIL + 0.4 * s.SPR;
  let climb = ter.mtnShare * s.CLB + (1 - ter.mtnShare) * (0.65 * s.HIL + 0.35 * s.CLB);
  if (ch) climb += (charStrength(s, ch) - climb) * 0.6 * Math.abs(ch); // v15: aanvallen op een korte steile klim vraagt punch, op een lange klim uithouding
  return ter.climbShare * climb + (1 - ter.climbShare) * (0.55 * s.TT + 0.45 * s.CLS);
}
// de kans dat een aanval lukt en waarom (ook gebruikt door de assistent)
function attackChance(a, pt, detail, ctx) {
  const { group, hardness = 1, gcLead = null, satellite = false, favRank = 99, sprintFinish = false, leadTime = null } = ctx;
  const ter = remainingTerrain(detail, pt.at), kind = pt.kind;
  const mine = x => staminaMult(x.stamina) * (1 - Math.min(0.12, 0.004 * (x.used || 0)));
  const Sa = attackStrength(a, ter, kind, pt.ch) * mine(a);
  const others = group.filter(o => o !== a && o.teamIdx !== a.teamIdx);
  const AM = ATK_MODEL, ss = others.map(o => attackStrength(o, ter, kind, pt.ch) * mine(o)).sort((x, y) => y - x);
  const Sb = Math.max(0.01, ss[Math.min(ss.length - 1, AM.ref - 1)] || 0.01); // vergeleken met de besten van de groep (de favorieten volgen elkaar ook)
  const rel = Sa / Sb;
  // eerst moet hij er nog bij zijn: wie op de klimmen ervoor gelost wordt, kan niet meer aanvallen
  const pre = remainingTerrain(detail, 0, pt.at);
  let surv = 1;
  if (pre.diff > 0.3) {
    const sp = o => (pre.mtnShare * o.st.CLB + (1 - pre.mtnShare) * (0.65 * o.st.HIL + 0.35 * o.st.CLB)) * mine(o);
    const sb = others.map(sp).sort((x, y) => y - x), relPre = sp(a) / Math.max(0.01, sb[Math.min(sb.length - 1, 9)] || 0.01); // bij de eerste tien op de klimmen?
    surv = 1 - Math.min(1, pre.diff / 3) * (1 - clamp((relPre - 0.8) / 0.18, 0, 1));
  }
  // wie heeft er belang bij om te jagen?
  const teams = new Set();
  others.forEach(o => {
    const t = o.teamIdx;
    if (gcLead != null && o.plan && (o.plan.role === 'kopman' || o.plan.role === 'beschermd') && a.gcTime - o.gcTime < 180) teams.add(t); // de aanvaller bedreigt hun klassement
    if (sprintFinish && o.st.SPR > 0.85 && o.plan && o.plan.role === 'kopman') teams.add(t); // ze willen een sprint
  });
  const flatness = 1 - ter.climbShare;
  const chase = teams.size * (0.25 + 0.75 * flatness) * clamp(1.3 - 0.4 * hardness, 0.7, 1.1); // een uitgedund peloton heeft minder knechten om te jagen
  const marked = favRank <= 3 ? -0.8 * flatness : 0.25 * flatness; // een favoriet wordt gevolgd, een outsider krijgt ruimte (vooral als het niet bergop gaat)
  const far = kind === 'laatste' ? 0 : -ter.R / AM.far;
  const freedom = leadTime == null || kind === 'laatste' ? 0 : AM.free * clamp((a.gcTime - leadTime - 300) / 900, 0, 1); // ver in het klassement: niemand rijdt erachter
  let z = AM.k * (rel - 1) - AM.chase * chase + marked + far + freedom + (satellite && ter.R > 20 ? 0.7 : 0) + (kind === 'laatste' ? AM.punch : AM.base);
  const p = clamp(surv / (1 + Math.exp(-z)), 0.02, 0.85);
  const gain = kind === 'laatste' ? 0.02 : Math.min(0.075, AM.g0 + 0.0009 * ter.R) * (1 + 2 * Math.max(0, rel - 1));
  const lose = kind === 'laatste' ? 0.004 : Math.min(0.03, 0.004 + 0.00035 * ter.R);
  const cost = kind === 'laatste' ? 1 : Math.min(8, 1 + 0.06 * ter.R);
  return { p, gain, lose, cost, rel, surv, chase: teams.size, ter };
}

// AI en assistent: welk aanvalspunt loont voor deze renner? (verwachte winst min risico; soms gewoon volgen)
function attackOptions(r, detail, state, sub) {
  const all = state.teams.flatMap(t => t.riders.filter(x => !x.out));
  TERRAIN = hillyOf(detail); MTERRAIN = mountainOf(detail, state.cfg); FCHAR = detail && detail.climbs && detail.climbs.length ? climbChar(detail, detail.climbKm ? detail.climbKm.indexOf(Math.max(...detail.climbKm)) : detail.climbs.length - 1) : null;
  const group = all.slice().sort((a, b) => basePerf(b, sub) * staminaMult(b.stamina) - basePerf(a, sub) * staminaMult(a.stamina)).slice(0, 25);
  if (!group.includes(r)) group.push(r);
  const favRank = group.indexOf(r) + 1;
  const sat = false, lastFlat = remainingTerrain(detail, (detail.km || 180) - 15).climbShare < 0.3;
  return attackPoints(detail).filter(x => x.kind !== 'geen').map(pt => {
    const c = attackChance(r, pt, detail, { group, hardness: 1, gcLead: state.gcLeader, satellite: sat, favRank, sprintFinish: lastFlat, leadTime: state.gcLeader && state.byId[state.gcLeader] ? state.byId[state.gcLeader].gcTime : null });
    return { id: pt.id, pt, p: c.p, ev: c.p * c.gain - (1 - c.p) * c.lose - 0.0012 * c.cost, c };
  });
}
function aiChooseAttack(r, detail, state, sub, rng) {
  const opts = attackOptions(r, detail, state, sub).filter(o => o.ev > 0.001);
  if (!opts.length) return 'geen';
  const w = { geen: 0.004 }; opts.forEach(o => w[o.id] = o.ev * o.ev * 1000);
  // v21: aanvallen kost meer; met weinig stamina spaart de AI zijn krachten voor later (vroege aanvallen eerst)
  const cf = state.cfg && state.cfg.staminaFit, AT = state.cfg && state.cfg.attack;
  if (cf && AT && r.stamina < 75) { const f = clamp((r.stamina - 15) / 60, 0.02, 1), m = state.cfg.atkCostMult || 1; opts.forEach(o => { const c = ((o.c && o.c.cost) || 2) * m; w[o.id] *= Math.pow(f, c); }); }
  return pickW(w, rng);
}

// v21: verwacht staminaverbruik voor een rol (zonder aanvallen, reacties en de hardheid van de koers): voor het koersplan
function staminaEstimate(cfg, field, r, role, sub, o = {}) {
  const p = FAM[sub], C = cfg.cost && cfg.cost[p], SF = cfg.staminaFit; if (!C || !SF) return null;
  let c;
  if (role === 'kopman') c = C.prot * (1 - Math.min(cfg.maxProtReduction, 0.13 * (o.support || 0)));
  else if (role === 'knecht') c = C.knecht + (o.protect ? 3 : 0);
  else if (role === 'vlucht') c = C.vlucht; else if (role === 'vrij') c = C.vrij; else if (role === 'shadow') c = C.shadow;
  else if (role === 'beschermd') c = (cfg.protCost && cfg.protCost[p]) || C.grup + 2; else c = C.grup;
  const v = field.filter(x => !x.out).map(x => basePerf(x, sub)).sort((a, b) => a - b), ref = v[v.length >> 1] || 1;
  const k = (SF.k[sub] ?? SF.k[p] ?? 0) * (role === 'grup' ? SF.grup : 1), f = clamp(1 + k * (1 - basePerf(r, sub) / ref), SF.min, SF.max);
  return Math.round(c * ((role === 'kopman' || role === 'shadow' || role === 'vrij') ? Math.max(1, f) : f));
}

// ---------- AI-tactiek per etappe ----------
// Doelen kiezen op basis van de renners die de ploeg echt heeft (na de draft) en bijsturen tijdens de ronde.
function teamCore(team) {
  const alive = team.riders.filter(r => !r.out);
  const by = f => alive.slice().sort((a, b) => f(b) - f(a));
  const leader = by(r => r.st.GC * 0.6 + r.st.CLB * 0.4)[0];
  const sprinter = by(r => r.st.SPR)[0];
  const climber = by(r => r.st.CLB).find(r => r !== leader);
  const puncher = by(r => r.st.HIL + r.st.CLS * 0.3).find(r => r !== leader && r !== sprinter);
  return { alive, by, leader, sprinter, climber, puncher };
}
function chooseGoals(state) {
  const { teams } = state;
  const rankOf = (f) => { const v = teams.map(t => f(teamCore(t))); return teams.map((t, i) => v.filter(x => x > v[i]).length + 1); };
  const gcR = rankOf(c => c.leader ? c.leader.st.GC * 0.6 + c.leader.st.CLB * 0.4 : 0);
  const spR = rankOf(c => c.sprinter ? c.sprinter.st.SPR : 0);
  const klR = rankOf(c => c.climber ? c.climber.st.CLB : 0);
  teams.forEach((t, i) => {
    const pref = t.strategy, g = { gc: false, green: false, kom: false };
    g.gc = gcR[i] <= 6 || (pref === 'gc' && gcR[i] <= 10) || (pref === 'mixed' && gcR[i] <= 8);
    const fl = state.flatCount || 6, top = Math.max(2, Math.round(4 * fl / 6));
    g.green = spR[i] <= top || (pref === 'green' && spR[i] <= 8) || (pref === 'mixed' && spR[i] <= 6);
    g.kom = (pref === 'kom' && klR[i] <= 12) || (!g.gc && klR[i] <= 4);
    g.allIn = g.gc && gcR[i] <= 2; // beste klassementsrenner(s) van de wereld: alles voor geel
    if (g.gc && !g.allIn && !g.green && spR[i] <= 10) g.green = true; // tweede doel: sprinter voor de vlakke ritten
    g.gcPlace = !g.gc && gcR[i] <= 14; // geen kanshebber voor geel, wel rijden voor een plaats in de top 10
    t.goals = g;
  });
}
function reviewGoals(state, stageNo) {
  if (stageNo < 8) return; // pas na de eerste bergrit
  const gc = state.teams.flatMap(t => t.riders.filter(r => !r.out)).sort((a, b) => a.gcTime - b.gcTime);
  const lead = gc[0].gcTime;
  state.teams.forEach(t => {
    const c = teamCore(t);
    if (t.goals.gc && (!c.leader || (c.leader.gcTime - lead > 900 && gc.indexOf(c.leader) > 15))) { t.goals.gc = false; t.goals.kom = t.goals.kom || !!c.climber; t.dropped = (t.dropped || '') + ' geel→bollen/etappes na rit ' + stageNo; }
    if (t.goals.gcPlace && (!c.leader || (c.leader.gcTime - lead > 1800 && gc.indexOf(c.leader) > 20))) t.goals.gcPlace = false;
    if (t.goals.green && (!c.sprinter || c.sprinter.st.SPR < 0.75)) t.goals.green = false;
  });
}
const goalsLabel = g => [g.gc && 'geel', g.gcPlace && 'top 10', g.green && 'groen', g.kom && 'bollen'].filter(Boolean).concat('etappes').join(' + ');

function planTeam(team, p, stageIdx, state, cfg) {
  const { alive, by, leader, sprinter, climber, puncher } = teamCore(team);
  const roles = {}; alive.forEach(r => roles[r.id] = { role: 'knecht', protect: null, pos: 0 });
  if (!alive.length) return roles;
  const g = team.goals, rng = state.rng;
  const free = r => r && roles[r.id].role === 'knecht' && !roles[r.id].protect;
  const setProt = (lead, k, f) => {
    if (!lead) return; roles[lead.id] = { role: 'kopman' };
    by(f).filter(r => r !== lead && free(r)).slice(0, k).forEach((h, i) => roles[h.id] = { role: 'knecht', protect: lead.id, pos: i + 1 });
  };
  const climbF = r => r.st.CLB * staminaMult(r.stamina);
  const flatF = r => (r.st.SPR + r.st.CLS) * staminaMult(r.stamina);
  const sendVlucht = (pred, chance) => {
    if (rng() > chance) return;
    const v = by(r => rouleur(r) * staminaMult(r.stamina) + (g.kom && (p === 'M' || p === 'H') ? r.st.CLB * 0.6 : 0))
      .find(r => free(r) && !state.gcTop.has(r.id) && r !== leader && r.stamina > 45 && (!pred || pred(r)) && !(cfg.greenBreak && (p === 'H' || p === 'M') && r.st.SPR > 0.8 && r.st.HIL < cfg.greenBreak.minHil));
    if (v) roles[v.id] = { role: 'vlucht' };
  };

  if (p === 'TT') { alive.forEach(r => roles[r.id] = { role: (g.gc && r === leader) || (g.gcPlace && r === leader) || r.st.TT > 0.8 ? 'kopman' : 'grup', protect: null }); return roles; }

  if (p === 'M') {
    if (g.gc) setProt(leader, 4, climbF);
    const komL = alive.find(r => r.id === state.komLeader);
    if (komL && free(komL) && komL !== leader) roles[komL.id] = { role: 'knecht', defend: 'kom' };
    else if (g.kom && climber && free(climber) && climber.stamina > 45 && !state.gcTop.has(climber.id)) roles[climber.id] = { role: 'vlucht', goal: 'kom' };
    if (g.green && sprinter && free(sprinter)) { roles[sprinter.id] = { role: 'grup' }; const h = by(climbF).find(r => free(r)); if (h) roles[h.id] = { role: 'grup', protect: sprinter.id }; }
    if (g.gcPlace) setProt(leader, 2, climbF);
    else if (!g.gc && leader && free(leader)) roles[leader.id] = leader.st.CLB > 0.75 ? { role: 'vrij' } : { role: 'knecht' };
    if (!g.gc && !g.kom) sendVlucht(null, 0.6);
  } else if (p === 'H') {
    // op een licht heuvelprofiel blijft de klassementsman beschermd in het peloton; pas op zwaar terrein rijdt hij mee voor de rit
    const light = stageIdx != null && TERRAIN < 0.55 && state.subNow === 'H';
    if ((g.gc || g.gcPlace) && light && leader && free(leader)) roles[leader.id] = { role: 'beschermd', protect: null, pos: 0 };
    else if (g.gc) setProt(leader, 2, climbF);
    else if (g.gcPlace) setProt(leader, 1, climbF);
    if (g.green && sprinter && free(sprinter)) {
      if (sprinter.st.HIL > 0.75) setProt(sprinter, 2, flatF);
      else if (sprinter.stamina > 55 && (cfg.greenBreak ? sprinter.st.HIL >= cfg.greenBreak.minHil && rng() < cfg.greenBreak.chance : rng() < 0.5)) roles[sprinter.id] = { role: 'vlucht', goal: 'green' };
    }
    if (puncher && free(puncher) && puncher.st.HIL > 0.6) roles[puncher.id] = { role: 'vrij' };
    if (g.kom && climber && free(climber) && climber.stamina > 50 && !state.gcTop.has(climber.id)) roles[climber.id] = { role: 'vlucht', goal: 'kom' };
    else sendVlucht(null, 0.45);
  } else if (p === 'C') {
    const cob = by(r => r.st.CLS).find(r => r !== leader);
    if (g.gc) setProt(leader, 1, r => r.st.CLS);
    setProt(cob, 2, r => r.st.CLS * staminaMult(r.stamina));
    if (g.green && sprinter && free(sprinter) && sprinter.stamina > 55 && rng() < 0.5) roles[sprinter.id] = { role: 'vlucht' };
    sendVlucht(null, 0.4);
  } else { // F
    // klassementsmannen zitten beschermd in het peloton: vooraan genoeg, maar geen trap te veel
    if (leader && leader !== sprinter && free(leader) && (g.gc || g.gcPlace || leader.st.GC > 0.85)) roles[leader.id] = { role: 'beschermd', protect: null, pos: 0 };
    if (sprinter && (g.green || sprinter.st.SPR > 0.75)) setProt(sprinter, g.allIn ? 1 : g.green ? 3 : 2, flatF);
    sendVlucht(null, g.green ? 0.1 : 0.25);
  }
  // v9: meer renners proberen mee te springen naarmate de rit zwaarder is (grote vluchten in de bergen)
  if (cfg.extraVlucht && cfg.extraVlucht[p]) cfg.extraVlucht[p].forEach(c => sendVlucht(null, c));
  // v2: wie leeg is, spaart zich, ook als hij als knecht was ingedeeld
  if (cfg.aiRest) alive.forEach(r => { const x = roles[r.id]; if (x.role === 'knecht' && !x.defend && r.stamina < cfg.aiRest) roles[r.id] = { role: 'grup' }; });
  // overige renners: steun voor de belangrijkste kopman (max 4 telt mee), moe in de bergen naar de groupetto
  const main = alive.find(r => roles[r.id].role === 'kopman');
  alive.forEach(r => {
    if (!free(r)) return;
    if (p === 'M' && r.stamina < 45) { roles[r.id] = { role: 'grup' }; return; }
    if (cfg.aiRest && r.stamina < cfg.aiRest) { roles[r.id] = { role: 'grup' }; return; }
    if (main) { const n = alive.filter(x => roles[x.id].protect === main.id).length; roles[r.id] = { role: 'knecht', protect: main.id, pos: n + 1 }; }
  });
  return roles;
}
// hoe sterk een kopman gemarkeerd wordt: de leider en wie dicht staat worden aangevallen,
// wie op een paar minuten staat kan een wiel pakken
function markedFactor(r, state, p) {
  // in de bergen is het man tegen man: een wiel houden lukt alleen wie sterk genoeg is, dus het isolement weegt er altijd zwaar
  const floor = { M: 0.75, H: 0.3, C: 0.3 }[p] ?? 0.3;
  const all = state.teams.flatMap(t => t.riders.filter(x => !x.out));
  const lead = Math.min(...all.map(x => x.gcTime));
  if (!isFinite(lead) || state.gcLeader == null) return Math.max(floor, 0.6);
  const gap = r.gcTime - lead;
  if (gap <= 60) return 1;
  if (gap >= 600) return floor;
  return 1 - (1 - floor) * (gap - 60) / 540;
}
// zwaarte van de rit volgens het parcours: meer zware beklimmingen = grotere verschillen
function stageHardness(detail, p) {
  if (!detail || !detail.climbs || p !== 'M') return 1;
  const big = detail.climbs.filter(c => c === 'HC' || c === '1').length;
  return clamp(0.85 + 0.1 * big, 0.8, 1.3);
}
// ---------- punten op het parcours (ook getoond aan de speler) ----------
const KOM_PTS = { HC: [20, 15, 12, 10, 8, 6, 4, 2], '1': [10, 8, 6, 4, 2, 1], '2': [5, 3, 2, 1], '3': [2, 1], '4': [1] };
const INTER_PTS = [20, 17, 15, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
const GREEN_FINISH = { F: [50, 30, 20, 18, 16, 14, 12, 10, 8, 7, 6, 5, 4, 3, 2], H: [30, 25, 22, 19, 17, 15, 13, 11, 9, 7, 6, 5, 4, 3, 2], C: [30, 25, 22, 19, 17, 15, 13, 11, 9, 7, 6, 5, 4, 3, 2], M: [20, 17, 15, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], TT: [20, 17, 15, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] };
const AVG_SPEED = { F: 44, H: 41, HU: 40, M: 36, MU: 35, C: 42, TT: 48, TTS: 50, TTL: 49, TTM: 33 };
function pointsPlan(detail) {
  const sub = detail.type, p = FAM[sub], km = detail.km || 180;
  const plan = { sprints: [], climbs: [], finishGreen: GREEN_FINISH[p] };
  if (p !== 'TT') plan.sprints.push({ name: 'Tussensprint', km: detail.sprintKm ?? Math.round(km * 0.55), pts: INTER_PTS });
  if (p !== 'TT') {
    const cl = detail.climbs || [], n = cl.length;
    cl.forEach((c, i) => {
      const last = i === n - 1, atFinish = last && (sub === 'MU' || sub === 'HU');
      plan.climbs.push({ cat: c, pts: KOM_PTS[c] || [1], km: atFinish ? km : detail.climbKm ? detail.climbKm[i] : Math.round(km * (0.15 + 0.75 * (i + 1) / (n + 0.4))), finish: atFinish, decisive: last });
    });
  }
  return plan;
}
// ---------- één etappe ----------
function simStage(state, stageNo, sub, detail) {
  const { cfg, rng, teams } = state;
  const p = FAM[sub];
  TERRAIN = hillyOf(detail); MTERRAIN = mountainOf(detail, state.cfg); FCHAR = detail && detail.climbs && detail.climbs.length ? climbChar(detail, detail.climbKm ? detail.climbKm.indexOf(Math.max(...detail.climbKm)) : detail.climbs.length - 1) : null;
  state.subNow = sub;
  const hard = p === 'M' && MTERRAIN != null ? 0.82 + 0.43 * MTERRAIN : stageHardness(detail, p); // v14: grotere verschillen in zware bergritten
  const events = [];
  const C = cfg.cost[p];
  const all = teams.flatMap(t => t.riders.filter(r => !r.out));
  const hpOf = ti => (state.humanPlans && state.humanPlans[ti]) || null;
  const plans = {}; teams.forEach(t => Object.assign(plans, t.human && hpOf(t.idx) ? humanRoles(t, hpOf(t.idx)) : planTeam(t, p, stageNo, state, cfg)));
  all.forEach(r => { r.plan = plans[r.id]; r.used = 0; });
  // gelletjes: kopmannen op sleuteldagen
  teams.forEach(t => t.riders.forEach(r => {
    r.gel = false;
    if (t.human) { const hpg = hpOf(t.idx); if (!r.out && hpg && hpg.gels && hpg.gels.includes(r.id) && t.gels > 0) { r.gel = true; t.gels--; (r.gelLog ||= []).push(stageNo); } return; }
    if (r.out || r.plan.role !== 'kopman' || t.gels <= 0) return;
    const key = (t.strategy === 'gc' && p === 'M') || (t.strategy === 'green' && p === 'F') || ((t.strategy === 'stages' || t.strategy === 'kom') && p === 'H');
    if (key && rng() < 0.45) { r.gel = true; t.gels--; }
  }));
  const log = { no: stageNo, profile: p, sub, vlucht: [], workers: [], vluchtWon: false };
  // ---- keuzes van de dag: finaletactiek, positie in de wind, banden ----
  const W = (detail && detail.weather) || {}; log.weather = W;
  const descent = (p === 'H' || p === 'M') && sub !== 'HU' && sub !== 'MU';
  const topK = Math.max(0.01, ...all.filter(r => r.plan.role === 'kopman').map(r => basePerf(r, sub) * staminaMult(r.stamina)));
  teams.forEach(t => {
    const hp = hpOf(t.idx), human = t.human && hp;
    t.front = false; t.tyres = 'normaal';
    if (W.wind && p !== 'TT') t.front = human ? !!hp.front : (t.goals.gc || t.goals.green || t.goals.gcPlace) ? rng() < 0.75 : rng() < 0.35;
    if (p === 'C') t.tyres = human ? (hp.tyres || 'normaal') : rng() < (t.goals.gc ? 0.6 : 0.35) ? 'veilig' : rng() < 0.5 ? 'snel' : 'normaal';
    // koersplan van de ploeg
    t.racePlan = 'rustig';
    if (p !== 'TT' && cfg.hardness) {
      if (human) t.racePlan = hp.race || 'rustig';
      else {
        const kop = t.riders.find(r => !r.out && r.plan.role === 'kopman');
        const rel = kop ? basePerf(kop, sub) * staminaMult(kop.stamina) / topK : 0;
        const leaderTeam = state.gcLeader && state.byId[state.gcLeader] && state.byId[state.gcLeader].teamIdx === t.idx;
        if ((p === 'M' || sub === 'HU' || (p === 'H' && TERRAIN > 0.6)) && (t.goals.gc || t.goals.gcPlace) && kop) t.racePlan = pickW(rel > 0.95 ? { rustig: 0.35, tempo: 0.3, hard_laat: 0.25, hard_vroeg: 0.1 } : rel > 0.88 ? { rustig: 0.6, tempo: 0.2, hard_laat: 0.15, hard_vroeg: 0.05 } : { rustig: 0.9, tempo: 0.1 }, rng);
        else if (p === 'C' && kop && kop.st.CLS > 0.9 && rel > 0.93) t.racePlan = pickW({ rustig: 0.4, tempo: 0.3, hard_laat: 0.2, hard_vroeg: 0.1 }, rng);
        if (leaderTeam && t.racePlan === 'rustig' && p !== 'F') t.racePlan = 'tempo';
      }
    }
    t.riders.forEach(r => {
      r.atk = null; r.react = null; r.tac = null;
      if (r.out || p === 'TT' || !cfg.attack || !['kopman', 'vrij', 'shadow', 'vlucht'].includes(r.plan.role)) return;
      if (human) {
        const x = (hp.roles && hp.roles[r.id]) || {};
        r.atk = p === 'F' ? x.atk || 'geen' : legacyAtk(detail, x.atk || 'geen'); r.react = new Set(x.react || []);
      } else if (p !== 'F' && cfg.attackPoints) {
        r.atk = aiChooseAttack(r, detail, state, sub, rng);
        r.react = defaultReact(r, state, p);
      } else {
        const rel = basePerf(r, sub) * staminaMult(r.stamina) / topK;
        r.atk = p === 'F' ? pickW(rel > 0.95 ? { geen: 0.65, slot: 0.3, laatste: 0.05 } : { geen: 0.5, slot: 0.3, laatste: 0.2 }, rng)
          : r.plan.role === 'vlucht' ? pickW({ geen: 0.3, voorlaatste: 0.3, slot: 0.25, laatste: 0.15 }, rng)
          : rel > 0.95 ? pickW({ geen: 0.25, eerste: 0.05, voorlaatste: 0.2, slot: 0.4, laatste: 0.1 }, rng)
          : pickW({ geen: 0.25, eerste: 0.15, voorlaatste: 0.3, slot: 0.2, laatste: 0.1 }, rng);
        r.react = defaultReact(r, state, p);
      }
      if (r.atk === 'vrij') r.atk = p !== 'F' && cfg.attackPoints ? aiChooseAttack(r, detail, state, sub, rng) : pickW(p === 'F' ? { laatste: 0.6, slot: 0.4 } : { eerste: 0.1, voorlaatste: 0.35, slot: 0.35, laatste: 0.2 }, rng);
      r.tac = r.atk;
    });
  });
  // koershardheid
  const HD = cfg.hardness;
  let hardness = 1;
  if (HD && p !== 'TT') {
    hardness = HD.base + teams.reduce((a, t) => a + (HD[t.racePlan] || 0), 0) * (p === 'F' ? 0.5 : 1);
    if (W.wind) hardness += 0.05; if (W.rain) hardness += 0.05;
    hardness = clamp(hardness, 0.7, HD.max);
    teams.forEach(t => { const w = HD.work[t.racePlan]; if (!w) return; const ks = t.riders.filter(r => !r.out && r.plan.role === 'knecht'); ks.forEach(r => r.used += C.control * w / Math.max(1, ks.length)); });
  }
  log.hardness = Math.round(hardness * 100) / 100;
  log.racePlans = teams.map(t => t.racePlan);
  log.choices = teams.map(t => ({ front: t.front, tyres: t.tyres, rest: t.restBonus || null }));

  // 1. vluchtvorming
  let vlucht = [];
  if (p !== 'TT') {
    const tries = shuffle(all.filter(r => r.plan.role === 'vlucht'), rng); // ook vluchters met een doel (bergpunten/sprintpunten)
    const BB = cfg.breakBlock, ter = BB ? startTerrain(detail) : 'vlak';
    log.startTerrain = BB ? ter : null;
    // v17: wie mag er niet weg? (menselijke ploegen kiezen zelf, AI-ploegen verdedigen hun truien)
    const blocks = BB ? teams.map(t => { const hp = hpOf(t.idx); return t.human && hp ? new Set((hp.block || []).map(Number)) : aiBlockList(t, state, p, all); }) : [];
    const blockers = (r) => teams.filter((t, i) => i !== r.teamIdx && blocks[i] && blocks[i].has(r.id));
    const knechtsOf = t => t.riders.filter(k => !k.out && k.plan.role === 'knecht').sort((a, b) => (b.plan.pos || 0) - (a.plan.pos || 0)); // de laatste in de rij eerst
    const blockN = {};
    tries.forEach(r => {
      const rb = teams[r.teamIdx].restBonus === 'aanval' ? cfg.rest.aanval.boost : 0;
      let pr = clamp(0.35 + rb + (r.gel && cfg.gelBreak ? cfg.gelBreak : 0) + 0.4 * (BB ? breakAbility(r, ter) : rouleur(r)) * staminaMult(r.stamina), 0, 0.95); // v11: een gelletje helpt; v17: volgens het terrein waar de vlucht ontstaat
      if (BB) blockers(r).forEach(t => {
        const ks = knechtsOf(t); if (!ks.length) return;
        const str = ks.slice(0, 4).reduce((a, k) => a + breakAbility(k, ter) * staminaMult(k.stamina - k.used), 0);
        const stop = clamp(BB.base + BB.per * str, 0, BB.max);
        pr *= 1 - stop;
        const n = blockN[t.idx] = (blockN[t.idx] || 0) + 1, k = ks[(n - 1) % ks.length]; k.used += BB.cost; // elke poging kost de knechten kracht, te beginnen bij de laatste in de rij
        (log.blocked ||= []).push({ id: r.id, team: t.idx, by: k.id, ok: null });
      });
      const ok = rng() < pr; if (ok) vlucht.push(r);
      (log.blocked || []).filter(b => b.id === r.id && b.ok === null).forEach(b => b.ok = !ok);
    });
    if (BB && log.blocked && log.blocked.length && HD) { hardness = clamp(hardness + Math.min(BB.hardMax, BB.hard * log.blocked.length), 0.7, HD.max); log.hardness = Math.round(hardness * 100) / 100; } // een harde start maakt de rit zwaarder
    vlucht = vlucht.slice(0, (cfg.vluchtMax && cfg.vluchtMax[sub]) || 9); // grootte hangt af van het terrein: op een vlakke rit laat het peloton er maar een handvol gaan
    // bollentrui verdedigen: alleen mee in de vlucht als daar een gevaar voor de bollentrui van de ploeg in zit
    all.filter(r => r.plan.defend === 'kom').forEach(r => {
      const ours = teams[r.teamIdx].riders.filter(x => !x.out).sort((a, b) => b.kom - a.kom)[0], ref = ours ? ours.kom : 0;
      const threat = ref > 0 ? vlucht.find(v => v.teamIdx !== r.teamIdx && v.kom + (cfg.komThreatMargin || 25) >= ref) : null;
      const d = { id: r.id, threat: threat ? threat.id : null, joined: false };
      if (threat && rng() < clamp(0.45 + 0.3 * rouleur(r) * staminaMult(r.stamina) + 0.2 * r.st.CLB, 0, 0.95)) { vlucht.push(r); r.plan = { role: 'vlucht', goal: 'kom', defend: 'kom' }; d.joined = true; }
      (log.defend ||= []).push(d);
    });
  }
  // v17: meespringen in de vlucht als een renner van je reactielijst vertrekt
  if (cfg.breakBlock && p !== 'TT') {
    const ter = log.startTerrain || 'vlak', cap = (cfg.vluchtMax && cfg.vluchtMax[sub]) || 9;
    teams.forEach(t => { const hp = hpOf(t.idx); if (!t.human || !hp || !hp.roles) return;
      t.riders.forEach(r => {
        const x = hp.roles[r.id]; if (r.out || !x || !x.vf || vlucht.includes(r) || r.plan.role === 'vlucht' || r.plan.role === 'grup') return;
        const target = vlucht.find(v => (x.react || []).map(Number).includes(v.id) && v.teamIdx !== t.idx); if (!target || vlucht.length >= cap + 3) return;
        const ok = rng() < clamp(0.3 + 0.45 * breakAbility(r, ter) * staminaMult(r.stamina), 0, 0.9);
        (log.followed ||= []).push({ id: r.id, target: target.id, ok });
        if (ok) { vlucht.push(r); r.plan = { role: 'vlucht', goal: null, followed: target.id, was: r.plan.role }; } else r.missed = true; // een mislukte poging kost kracht
      });
    });
  }
  log.vlucht = vlucht.map(r => r.id);
  // v9: wie de vlucht mist, valt terug op wat zijn ploeg vroeg (eerste knecht, knecht achteraan, vrijbuiter of kopman)
  if (cfg.missFallback && p !== 'TT') {
    all.forEach(r => r.missed = false);
    const missed = all.filter(r => r.plan.role === 'vlucht' && !vlucht.includes(r));
    log.missed = [];
    missed.forEach(r => {
      const fb = r.plan.fallback || (r.plan.goal ? 'k1' : 'k');
      r.missed = true; log.missed.push({ id: r.id, to: fb });
      if (fb === 'kopman') { r.plan = { role: 'kopman', protect: null, pos: 0 }; return; }
      if (fb === 'vrij') { r.plan = { role: 'vrij' }; return; }
      const lead = teams[r.teamIdx].riders.find(x => !x.out && x !== r && x.plan.role === 'kopman');
      r.plan = lead ? { role: 'knecht', protect: lead.id, pos: fb === 'k1' ? 0.5 : 9 } : { role: 'knecht' };
    });
  }
  // v16: knechten in en voor de vlucht
  if (cfg.breakKnecht && p !== 'TT') {
    all.forEach(r => { r.bk = null; });
    vlucht.forEach(r => { const L = r.plan.vprotect && state.byId[r.plan.vprotect]; if (L && L !== r && L.teamIdx === r.teamIdx && vlucht.includes(L)) { r.bk = L.id; r.atk = null; (log.breakKnecht ||= []).push({ id: r.id, for: L.id }); } }); // zitten ze er allebei in, dan werkt hij voor zijn kopman; anders rijdt hij voor zichzelf
    all.forEach(r => { // een knecht in het peloton die voor een vluchter werkt: zit die vooraan, dan helpt hij de kopman van de ploeg (of niemand)
      if (r.plan.role !== 'knecht' || !r.plan.protect) return;
      const L = state.byId[r.plan.protect];
      if (L && vlucht.includes(L)) { const k = teams[r.teamIdx].riders.find(x => !x.out && x.plan.role === 'kopman'); r.plan = { ...r.plan, protect: k ? k.id : null }; }
    });
  }
  // v12: hoeveel knechten een beschermde kopman bewaken
  all.forEach(r => { r.guards = cfg.guard && r.plan.role === 'beschermd' ? Math.min(cfg.guard.max, all.filter(h => h.plan.role === 'knecht' && h.plan.protect === r.id).length) : 0; });
  const vluchtTeams = new Set(vlucht.map(r => r.teamIdx));

  // 2. controle: wie werkt
  const gcLeaderId = state.gcLeader;
  const workTeams = [], mode = {};
  if (p !== 'TT' && vlucht.length) {
    // alleen ploegen met echt belang werken, maximaal cfg.maxWorkTeams
    const cand = [];
    const free = ti => !vluchtTeams.has(ti) && !cand.includes(ti);
    const gcSorted = all.filter(r => !r.out).sort((a, b) => a.gcTime - b.gcTime);
    const leaderTeam = gcLeaderId && state.byId[gcLeaderId] ? state.byId[gcLeaderId].teamIdx : null;
    if (p === 'F') {
      // ploegen van de beste frisse sprinters die voor de rit gaan, plus de groene trui
      const spr = all.filter(r => r.plan.role === 'kopman' && r.st.SPR > 0.75).sort((a, b) => basePerf(b, 'F') * staminaMult(b.stamina) - basePerf(a, 'F') * staminaMult(a.stamina));
      spr.forEach(r => { if (cand.length < 3 && free(r.teamIdx)) cand.push(r.teamIdx); });
      const gj = state.greenLeader && state.byId[state.greenLeader];
      if (gj && !gj.out && free(gj.teamIdx)) cand.push(gj.teamIdx);
    } else {
      // heuvel, berg, kasseien: de ploeg van het geel (of de eerste klassementsploeg zonder renner in de vlucht)
      const first = gcSorted.find(r => free(r.teamIdx));
      const vMin0 = Math.min(...vlucht.map(r => r.gcTime));
      const leadRider = gcLeaderId && state.byId[gcLeaderId];
      const threat = leadRider && vMin0 - leadRider.gcTime < (cfg.breakThreat || 600);
      // klassementsploegen jagen niet zomaar: ze kijken naar wat er komt en naar de sterkte van de kopgroep.
      // Alleen bij een aankomst bergop met een zwakke kopgroep en een frisse kopman gaan ze voor de rit.
      const kop = leaderTeam !== null && teams[leaderTeam].riders.find(r => !r.out && r.plan.role === 'kopman');
      const bestV = Math.max(...vlucht.map(r => basePerf(r, sub)));
      const weakBreak = kop && bestV < 0.85 * basePerf(kop, sub);
      const wantsStage = kop && weakBreak && (sub === 'MU' || sub === 'HU') && kop.stamina > 75 && rng() < 0.5;
      // gat controleren: de dichtste vluchter staat binnen het controlegebied, maar is (nog) geen echt gevaar
      const near = leadRider ? vMin0 - leadRider.gcTime : Infinity;
      const leaderMode = threat || wantsStage ? 'chase' : near < (cfg.controlGap || 600) ? 'control' : null;
      if (leaderTeam !== null && free(leaderTeam) && leaderMode) { cand.push(leaderTeam); mode[leaderTeam] = leaderMode; }
      else if (!leadRider && first) cand.push(first.teamIdx);
      // andere klassementsploegen alleen als een vluchter hun kopman bedreigt (binnen 5 minuten)
      const vMin = Math.min(...vlucht.map(r => r.gcTime));
      teams.forEach((tm, ti) => {
        if (!free(ti) || !(tm.goals.gc || tm.goals.gcPlace)) return;
        const lead = tm.riders.filter(r => !r.out).sort((a, b) => a.gcTime - b.gcTime)[0];
        if (lead && vMin - lead.gcTime < (cfg.breakThreat || 240)) cand.push(ti);
      });
      if (p === 'C') { const cob = all.filter(r => r.plan.role === 'kopman' && r.st.CLS > 0.85).sort((a, b) => b.st.CLS - a.st.CLS)[0]; if (cob && free(cob.teamIdx)) cand.push(cob.teamIdx); }
    }
    let wt = cand.slice(0, cfg.maxWorkTeams || 3);
    // wie trekt de kar? ploegen met hetzelfde belang kunnen gokken dat de anderen het werk doen
    const refused = [];
    if (cfg.speculate && wt.length >= 2) wt = wt.filter((ti, k) => { if (k === 0 || teams[ti].human || mode[ti] === 'control') return true; if (rng() < cfg.speculate) { refused.push(ti); return false; } return true; });
    teams.forEach(x => { const hpx = x.human && hpOf(x.idx); if (hpx && wt.includes(x.idx) && ({ never: 'let' }[hpx.work] || hpx.work) === 'let') refused.push(x.idx); });
    log.refused = refused;
    teams.forEach(x => {
      const hpx = x.human && hpOf(x.idx), hi = x.idx; if (!hpx) return;
      const w = { never: 'let', always: 'chase' }[hpx.work] || hpx.work;
      if (w === 'let') wt = wt.filter(y => y !== hi);
      if ((w === 'chase' || w === 'control') && !vluchtTeams.has(hi)) { if (!wt.includes(hi)) wt.push(hi); mode[hi] = w; }
    });
    workTeams.push(...wt);
  }
  // de ploeg van het geel maakt het tempo, ook zonder vlucht
  if (cfg.leaderControl && p !== 'TT' && p !== 'F' && !workTeams.length && gcLeaderId && state.byId[gcLeaderId] && !state.byId[gcLeaderId].out) {
    const ti = state.byId[gcLeaderId].teamIdx, ks = teams[ti].riders.filter(r => !r.out && r.plan.role === 'knecht');
    ks.forEach(r => r.used += C.control * cfg.leaderControl / Math.max(1, ks.length));
    if (ks.length) workTeams.push(ti);
  }
  log.workers = workTeams.slice();
  workTeams.forEach(ti => { if (!mode[ti]) mode[ti] = 'chase'; });
  log.workMode = mode;
  workTeams.forEach(ti => {
    const ks = teams[ti].riders.filter(r => !r.out && r.plan.role === 'knecht');
    const share = C.control * (mode[ti] === 'control' ? 0.5 : 1) / workTeams.length / Math.max(1, ks.length);
    ks.forEach(r => r.used += share);
  });

  // vlucht slaagt?
  if (vlucht.length) {
    const q = vlucht.reduce((a, r) => a + basePerf(r, sub), 0) / vlucht.length;
    const chase = workTeams.reduce((a, ti) => a + (mode[ti] === 'control' ? 0.3 : 1) * teams[ti].riders.filter(r => !r.out && r.plan.role === 'knecht').reduce((b, r) => b + rouleur(r) * staminaMult(r.stamina), 0), 0);
    let prob = (cfg.vluchtBase[sub] ?? cfg.vluchtBase[p] ?? 0) * (1 + 0.08 * (vlucht.length - 3)) * (0.4 + 0.9 * q) * Math.exp(-chase / 9);
    if (vlucht.some(r => state.gcTop10.has(r.id))) prob *= 0.15; // gevaarlijke klassementsrenner mee: peloton laat niet gaan
    log.vluchtWon = rng() < clamp(prob * 2.2, 0.01, 0.9);
  }

  // waaiers: bij zijwind breekt het peloton; wie niet vooraan zit, riskeert de tweede groep
  const ech = new Set();
  if (W.wind && p !== 'TT' && cfg.echelon && rng() < (cfg.weather.echelonChance || 1)) {
    const E = cfg.echelon;
    teams.forEach(t => { if (t.front) t.riders.filter(r => !r.out && r.plan.role === 'knecht').forEach(r => r.used += E.frontCost); });
    all.forEach(r => {
      if (vlucht.includes(r)) return;
      if (r.plan.role === 'grup') { ech.add(r.id); return; }
      const risk = (teams[r.teamIdx].front ? E.caughtFront : E.caught) * clamp(1.3 - 0.6 * rouleur(r), 0.6, 1.3) * (r.plan.role === 'beschermd' ? 0.5 * (1 - (cfg.guard ? cfg.guard.ech * (r.guards || 0) : 0)) : 1);
      if (rng() < risk) ech.add(r.id);
    });
    log.echelon = { gap: Math.round(E.gap[0] + rng() * (E.gap[1] - E.gap[0])), caught: [...ech].filter(id => state.byId[id].plan.role !== 'grup') };
  }
  // 3. steunscore + prestatie
  const supportOf = {};
  all.forEach(r => { if (r.plan.role === 'knecht' && r.plan.protect) (supportOf[r.plan.protect] ||= []).push(r); });
  all.forEach(r => { if (r.bk) { r.plan.pos = -1; (supportOf[r.bk] ||= []).push(r); } });
  const bkMult = (cfg.breakKnecht && cfg.breakKnecht.mult) || 1; // in een kleine vlucht weegt één ploegmaat zwaarder dan in het peloton // v16: de knecht in de vlucht rijdt vooraan in de trein van zijn kopman
  const perf = {}, luckF = {}, timeAdd = {};
  const supFor = (r, helpers) => { let support = 0; helpers.forEach((h, i) => { if (ech.has(h.id) && !ech.has(r.id)) return; support += (cfg.knechtWeights[i] || 0) * (h.bk ? bkMult : 1) * knechtValue(h, sub) * staminaMult(h.stamina) * clamp(1 - (cfg.workFatigue || 0) * h.used, 0.6, 1) * (cfg.chem && h.realTeam && h.realTeam === r.realTeam ? 1 + cfg.chem : 1) * (h.gel && cfg.gelKnecht ? 1 + cfg.gelKnecht : 1); }); return support * clamp(1.4 - 0.45 * hardness, 0.6, 1.1); }; // in een harde koers houden knechten het minder lang vol
  // v12: schaduwkopman. Zit de kopman in de tweede waaier en hij niet, dan rijdt de ploeg vanaf nu voor hem
  log.takeover = [];
  const SH = {}; // ploeg -> { L: kopman, S: schaduwkopman }
  if (cfg.shadow && p !== 'TT') teams.forEach(t => {
    const S = t.riders.find(r => !r.out && r.plan.role === 'shadow'), L = t.riders.find(r => !r.out && r.plan.role === 'kopman');
    if (!S || !L) return; SH[t.idx] = { L, S };
    if (ech.has(L.id) && !ech.has(S.id)) { supportOf[S.id] = (supportOf[L.id] || []).concat(supportOf[S.id] || []); supportOf[L.id] = []; SH[t.idx].took = true; log.takeover.push({ team: t.idx, from: L.id, to: S.id, why: 'waaier' }); }
  });
  all.forEach(r => {
    const helpers = (supportOf[r.id] || []).sort((a, b) => a.plan.pos - b.plan.pos);
    let support = supFor(r, helpers);
    const sh = SH[r.teamIdx];
    if (sh && sh.L === r && !sh.took && !(ech.has(sh.S.id) && !ech.has(r.id))) support += cfg.shadow.help * knechtValue(sh.S, sub) * staminaMult(sh.S.stamina); // de schaduwkopman als laatste helper in de finale
    r.support = support; r.helpN = helpers.length;
  });
  // v8: een sprinter zonder (genoeg) trein zoekt het wiel van de sterkste trein; lukt dat, dan krijgt hij een deel van die steun
  if (cfg.wheel && p === 'F') {
    const W = cfg.wheel, trains = all.filter(r => (r.plan.role === 'kopman' || r.plan.role === 'vrij') && r.st.SPR >= W.minSpr);
    trains.forEach(r => {
      r.wheel = null;
      const best = Math.max(0, ...trains.filter(o => o.teamIdx !== r.teamIdx).map(o => o.support || 0));
      const target = W.share * best;
      if (target <= (r.support || 0)) return;
      const pos = 0.5 * r.st.HIL + 0.5 * r.st.CLS; // vooraan zitten en een wiel houden
      if (rng() < clamp(W.p + W.posW * (pos - 0.6), 0.2, 0.9)) { r.support = target; r.wheel = true; } else r.wheel = false;
    });
    log.sprinters = trains.map(r => ({ id: r.id, n: r.helpN, wheel: r.wheel ?? null }));
  }
  all.forEach(r => {
    const support = r.support || 0;
    let m = staminaMult(r.stamina) * (1 + cfg.noise * gauss(rng));
    if (r.gel) m *= 1 + cfg.gel.boost;
    const tm = teams[r.teamIdx];
    if (tm.restBonus === 'verken' && (r.plan.role === 'kopman' || r.plan.role === 'shadow') && p !== 'F') m *= 1 + cfg.rest.verken.boost;
    if (p === 'C' && cfg.tyres && cfg.tyres[tm.tyres]) m *= cfg.tyres[tm.tyres].perf;
    if (ech.has(r.id)) m *= 0.9; // in de tweede waaier rijdt niemand nog voor de rit
    const ST = p === 'F' && !log.vluchtWon && cfg.sprintTrain; // v21: in een massasprint maakt een goede trein echt verschil
    // v21: in de sprint zelf liggen de topsnelheden dichter bij elkaar dan de ratings: boven 1.0 telt sprintkracht maar half
    let v = (ST && ST.compress && sub === 'F' && r.st.SPR > 1 ? basePerf(r, sub) - 0.85 * (r.st.SPR - 1) * (1 - ST.compress) : basePerf(r, sub)) * m;
    const role = r.plan.role;
    // v21: een massasprint is chaos: zonder goede trein zit een sprinter vaker ingesloten of verkeerd gepositioneerd
    if (ST && ST.box && (role === 'kopman' || role === 'vrij' || role === 'shadow') && r.st.SPR >= 0.75 && rng() < clamp(ST.box.p - ST.box.perSupport * support, ST.box.min, ST.box.p)) { v *= 1 - (ST.box.lo + rng() * (ST.box.hi - ST.box.lo)); (log.boxed ||= []).push(r.id); }
    if (role === 'kopman' || role === 'vrij' || role === 'shadow' || (role === 'vlucht' && cfg.breakKnecht)) v *= 1 + (ST && role !== 'vlucht' ? Math.min(ST.max, ST.per * support) : Math.min(cfg.maxFinaleBonus, cfg.finaleBonusPerSupport * support)); // v16: ook een vluchter met een knecht in de vlucht
    // geïsoleerde kopman: in heuvels en bergen wordt hij aangevallen en moet hij alles zelf dichtrijden
    const iso = cfg.isolation && cfg.isolation[p];
    if (iso && role === 'kopman') v *= 1 - iso * markedFactor(r, state, p) * hard * (1 - Math.min(1, support / cfg.isolationNeed));
    if (role === 'knecht') v *= r.plan.protect ? 0.93 : 0.88;
    if (r.bk) v *= 0.93; // v16: werkt in de vlucht voor zijn kopman
    if (role === 'beschermd') v *= p === 'F' ? 0.9 : 0.95;
    if (role === 'shadow' && SH[r.teamIdx] && !SH[r.teamIdx].took) v *= 1 - cfg.shadow.cost; // hij spendeert wat aan zijn kopman
    if (role === 'knecht' && r.used > 12) v *= 0.85;
    if (role === 'grup') v *= p === 'TT' ? 0.85 : 0.6;
    if (role === 'vlucht' && !vlucht.includes(r)) v *= 0.85;
    if (role === 'vrij' && (p === 'H' || p === 'C')) v *= 1.03;
    if (cfg.formDrift) { r.form = 1 + cfg.formDrift.keep * ((r.form || 1) - 1) + cfg.formDrift.step * gauss(rng); v *= r.form; }
    const K = cfg.crisis;
    if (K && (p === 'M' || p === 'H') && r.stamina < K.below && rng() < K.chance * (K.below - r.stamina) / K.below) { v *= 1 - K.loss; events.push({ id: r.id, what: 'crisis (op)' }); }
    // pech kost je de rit, maar maar een beperkte tijd in het klassement
    const L = cfg.luck; luckF[r.id] = 1; timeAdd[r.id] = 0;
    if (L) {
      const hit = (f, sec, what) => { v *= f; luckF[r.id] *= f; timeAdd[r.id] += Math.round(sec); events.push({ id: r.id, what }); };
      if (rng() < L.badDay) hit(0.94, 5 + rng() * 20, 'slechte dag');
      const tyr = p === 'C' && cfg.tyres && cfg.tyres[teams[r.teamIdx].tyres] ? cfg.tyres[teams[r.teamIdx].tyres].punct : 1, wet = W.rain ? 1.6 : 1;
      if (rng() < (L.puncture[p] || 0) * tyr * (W.rain ? 1.3 : 1)) hit(0.96, 10 + rng() * 30, 'lekke band');
      if (rng() < (L.crash[p] || 0) * wet * (role === 'beschermd' ? 0.6 * (1 - (cfg.guard ? cfg.guard.crash * (r.guards || 0) : 0)) : 1)) { r.stamina = clamp(r.stamina - 8, 0, 100); hit(0.94, 20 + rng() * 60, 'valpartij'); }
    }
    perf[r.id] = v;
  });
  // v12: valt de kopman tijdens de rit (val, slechte dag, crisis), dan rijden de knechten verder voor de schaduwkopman
  Object.values(SH).forEach(sh => {
    if (sh.took) return;
    const bad = events.some(e => e.id === sh.L.id && /valpartij|slechte dag|crisis/.test(e.what)) && !events.some(e => e.id === sh.S.id && /valpartij|slechte dag|crisis/.test(e.what));
    if (!bad) return;
    const helpers = (supportOf[sh.L.id] || []).sort((a, b) => a.plan.pos - b.plan.pos);
    const sNew = supFor(sh.S, helpers) + (sh.S.support || 0), bonus = x => 1 + Math.min(cfg.maxFinaleBonus, cfg.finaleBonusPerSupport * x);
    perf[sh.S.id] *= bonus(sNew) / bonus(sh.S.support || 0) / (1 - cfg.shadow.cost);
    sh.S.support = sNew; log.takeover.push({ team: sh.S.teamIdx, from: sh.L.id, to: sh.S.id, why: 'pech' });
  });

  // volgorde aankomst
  let order;
  // dagvorm: iedereen gooit een gewogen dobbelsteen; soms vindt een renner 'de benen' van zijn leven
  const F = cfg.form;
  if (F) all.forEach(r => { if (rng() < F.superDay) { perf[r.id] *= 1 + F.superBoost * (0.5 + rng() * 0.5); (log.superDay ||= []).push(r.id); } });
  // finale: wie dicht bij de beste zit, maakt kans; de uitslag is een gewogen loting (sterker = grotere kans, geen garantie)
  const lottery = group => {
    if (!F || group.length < 2) return group;
    const best = perf[group[0].id], d = F.contender[p] || 0.04, tau = F.tau * best;
    const cont = group.filter(r => perf[r.id] >= best * (1 - d)), rest = group.slice(cont.length);
    const out = [], pool = cont.slice();
    while (pool.length) {
      const w = pool.map(r => Math.exp((perf[r.id] - best) / tau)), sum = w.reduce((a, b) => a + b, 0);
      let x = rng() * sum, k = 0; while (x > w[k]) { x -= w[k]; k++; }
      out.push(pool.splice(Math.min(k, pool.length - 1), 1)[0]);
    }
    // in de finalegroep finisht iedereen in (bijna) dezelfde tijd als de winnaar
    out.forEach((r, i) => { if (i) perf[r.id] = Math.min(perf[out[i - 1].id], perf[r.id] + (best - perf[r.id]) * 0.8); });
    return out.concat(rest);
  };
  // finale: aanvallen op de gekozen momenten, reageren volgens de reactielijst
  const tacLog = log.tactics = [], atkLog = log.attacks = [];
  const MOM = ['eerste', 'voorlaatste', 'slot', 'laatste'];
  const AT = cfg.attack;
  const attacks = (group, isBreak) => {
    if (!AT || p === 'TT' || group.length < 2) return;
    const best = Math.max(...group.map(r => perf[r.id]));
    const cont = group.filter(r => !ech.has(r.id) && perf[r.id] >= best * (1 - AT.window) && r.plan.role !== 'grup' && r.plan.role !== 'beschermd');
    const sc = AT.famScale[sub] ?? AT.famScale[p] ?? 1;
    const delta = {}; cont.forEach(r => delta[r.id] = 0);
    const away = new Set(), reacted = new Set();
    const atkers = cont.filter(r => MOM.includes(r.atk)).sort((a, b) => MOM.indexOf(a.atk) - MOM.indexOf(b.atk) || rng() - 0.5);
    atkers.forEach(a => {
      if (away.has(a.id) && a.atk !== 'laatste') return; // zit al vooraan
      const m = a.atk, pa = perf[a.id] * (1 + delta[a.id]);
      const resp = p === 'F' ? [] : cont.filter(o => o !== a && o.teamIdx !== a.teamIdx && o.react && o.react.has(a.id) && !away.has(o.id));
      const followers = [], dropped = [];
      resp.forEach(o => { reacted.add(o.id); const po = perf[o.id] * (1 + delta[o.id]) * (0.97 + 0.06 * rng()); if (po >= pa * 0.985) followers.push(o); else dropped.push(o); });
      const entry = { id: a.id, m, followers: followers.map(x => x.id), dropped: dropped.map(x => x.id), ok: false };
      dropped.forEach(o => delta[o.id] -= 0.01 * sc);
      if (followers.some(o => perf[o.id] > pa * 1.04) && rng() < 0.5) { delta[a.id] -= AT.fail[m] * sc * 0.5; entry.neutral = true; atkLog.push(entry); return; }
      // kans dat de aanval standhoudt: kracht, moment, wie er nog kan achtervolgen, hoe hard de koers al was
      const chasers = new Set(cont.filter(o => o !== a && !followers.includes(o) && !away.has(o.id) && (o.support || 0) > 0.4).map(o => o.teamIdx)).size;
      const sat = !isBreak && log.vlucht.length && !log.vluchtWon && vlucht.some(v => v.teamIdx === a.teamIdx && v !== a) && (m === 'eerste' || m === 'voorlaatste') ? AT.satellite : 0;
      let pr = AT.base[m] * Math.pow(pa / best, AT.exp || 8) * Math.exp(-0.12 * chasers * (sub === 'H' ? 1.6 - TERRAIN : 1)) * (0.7 + 0.3 * hardness) * (1 + 0.15 * Math.min(2, a.support || 0)) + sat;
      if (followers.length) pr *= 0.85; // met meer renners vooraan wordt het een groepje: minder winst, maar geen alleingang
      entry.ok = rng() < clamp(pr, 0.03, 0.85);
      const gain = AT.gain[m] * sc * (0.6 + 0.8 * rng());
      if (entry.ok) { delta[a.id] += gain * (followers.length ? 0.8 : 1); followers.forEach(o => { delta[o.id] += gain * 0.75; away.add(o.id); }); away.add(a.id); }
      else delta[a.id] -= AT.fail[m] * sc;
      atkLog.push(entry);
    });
    cont.forEach(r => { perf[r.id] *= 1 + delta[r.id]; if (MOM.includes(r.atk) || reacted.has(r.id)) tacLog.push({ id: r.id, tac: r.atk, d: Math.round(delta[r.id] * 1000) / 1000, reacted: reacted.has(r.id) }); });
  };
  // v5: in heuvels, bergen en op kasseien vallen renners aan op een gekozen punt van het parcours
  const attacksAt = (group, isBreak) => {
    if (group.length < 2) return;
    const km = (detail && detail.km) || 180, P = attackPoints(detail || { type: sub, km });
    const best = Math.max(...group.map(r => perf[r.id]));
    const cont = group.filter(r => !ech.has(r.id) && perf[r.id] >= best * (1 - AT.window) && r.plan.role !== 'grup' && r.plan.role !== 'beschermd');
    const sc = AT.famScale[sub] ?? AT.famScale[p] ?? 1;
    const delta = {}; cont.forEach(r => delta[r.id] = 0);
    const away = new Set(), reacted = new Set();
    const ptOf = r => P.find(x => x.id === r.atk && x.kind !== 'geen');
    const rankOf = {}; cont.slice().sort((a, b) => perf[b.id] - perf[a.id]).forEach((r, i) => rankOf[r.id] = i + 1);
    const lastFlat = remainingTerrain(detail || { km }, km - 15).climbShare < 0.3;
    cont.filter(ptOf).sort((a, b) => ptOf(a).at - ptOf(b).at || rng() - 0.5).forEach(a => {
      const pt = ptOf(a);
      if (away.has(a.id) && pt.kind !== 'laatste') return; // zit al vooraan
      const resp = cont.filter(o => o !== a && o.teamIdx !== a.teamIdx && o.react && o.react.has(a.id) && !away.has(o.id));
      const followers = [], dropped = [], pa = perf[a.id] * (1 + delta[a.id]);
      resp.forEach(o => { reacted.add(o.id); const po = perf[o.id] * (1 + delta[o.id]) * (0.97 + 0.06 * rng()); if (po >= pa * 0.985) followers.push(o); else dropped.push(o); });
      const sat = !isBreak && log.vlucht.length && vlucht.some(v => v.teamIdx === a.teamIdx && v !== a);
      const ch = attackChance(a, pt, detail || { km, type: sub }, { group: cont.filter(o => !away.has(o.id) || o === a), hardness, gcLead: gcLeaderId, satellite: sat, favRank: rankOf[a.id], sprintFinish: lastFlat, leadTime: gcLeaderId && state.byId[gcLeaderId] ? state.byId[gcLeaderId].gcTime : null });
      const entry = { id: a.id, m: pt.id, kind: pt.kind, at: pt.at, cat: pt.cat, followers: followers.map(x => x.id), dropped: dropped.map(x => x.id), ok: false, cost: ch.cost, chance: Math.round(ch.p * 100) };
      dropped.forEach(o => delta[o.id] -= 0.01 * sc);
      let pr = ch.p * (followers.length ? 0.85 : 1); // met meer renners vooraan wordt het een groepje
      entry.ok = rng() < pr;
      if (entry.ok) {
        const gain = ch.gain * sc * (0.6 + 0.8 * rng());
        delta[a.id] += gain * (followers.length ? 0.8 : 1); followers.forEach(o => { delta[o.id] += gain * 0.75; away.add(o.id); }); away.add(a.id);
        // vroeg aangevallen terwijl de vlucht vooruit blijft: hij springt naar de kopgroep
        if (!isBreak && log.vluchtWon && pt.at < 0.55 * km) { [a, ...followers].forEach(x => { if (!vlucht.includes(x)) { vlucht.push(x); log.vlucht.push(x.id); } }); entry.joined = true; }
      } else delta[a.id] -= ch.lose * sc;
      atkLog.push(entry);
    });
    cont.forEach(r => { perf[r.id] *= 1 + delta[r.id]; if (ptOf(r) || reacted.has(r.id)) tacLog.push({ id: r.id, tac: r.atk, d: Math.round(delta[r.id] * 1000) / 1000, reacted: reacted.has(r.id) }); });
  };
  const atkFn = p !== 'F' && cfg.attackPoints ? attacksAt : attacks;
  if (log.vluchtWon) atkFn(vlucht, true);
  atkFn(all.filter(r => !(log.vluchtWon && vlucht.includes(r))), false);
  const peloton = lottery(all.filter(r => !(log.vluchtWon && vlucht.includes(r))).sort((a, b) => perf[b.id] - perf[a.id]));
  if (log.vluchtWon) order = lottery(vlucht.slice().sort((a, b) => perf[b.id] - perf[a.id])).concat(peloton);
  else order = peloton;

  // tijden
  const spread = (cfg.spread || {})[sub] * hard * (p === 'TT' ? 1 : 0.6 + 0.4 * hardness);
  const best = perf[order[0].id];
  let vluchtGap = log.vluchtWon ? 60 + rng() * (p === 'F' ? 120 : 600) : 0;
  // v2: echt achtervolgd en toch weggebleven? Dan houdt de vlucht maar een klein gat over
  // v2: achtervolgd voor het klassement? Dan krijgt de best geplaatste vluchter zelden veel meer dan zijn achterstand op geel
  if (log.vluchtWon && cfg.chasedGap && p !== 'F' && Object.values(mode).includes('chase') && gcLeaderId && state.byId[gcLeaderId]) {
    const near = Math.min(...vlucht.map(r => r.gcTime)) - state.byId[gcLeaderId].gcTime;
    vluchtGap = Math.min(vluchtGap, Math.max(cfg.chasedGap[0] + rng() * cfg.chasedGap[1], near - 30 + rng() * 120));
  }
  // wie het gat controleert, laat de vlucht niet meer tijd pakken dan veilig is voor het klassement
  if (log.vluchtWon && Object.values(mode).includes('control') && gcLeaderId && state.byId[gcLeaderId]) {
    const near = Math.min(...vlucht.map(r => r.gcTime)) - state.byId[gcLeaderId].gcTime;
    vluchtGap = Math.min(vluchtGap, Math.max(45, near - (cfg.breakThreat || 240)));
  }
  const pelBest = peloton.length ? perf[peloton[0].id] : best;
  order.forEach(r => {
    let t;
    const pt = perf[r.id] / (luckF[r.id] || 1); // tijd zonder pech; de pech zelf kost een vaste, beperkte tijd
    if (log.vluchtWon && vlucht.includes(r)) t = (best - pt) / best * spread * 0.3;
    else t = vluchtGap + Math.max(0, (pelBest - pt) / pelBest) * spread;
    t += timeAdd[r.id] || 0;
    if (p === 'F' && r.plan.role !== 'grup' && t - vluchtGap < 40) t = vluchtGap; // zelfde tijd in de bunch
    if (ech.has(r.id) && log.echelon && r.plan.role !== 'grup') t += log.echelon.gap * (r.plan.role === 'beschermd' && cfg.guard ? 1 - cfg.guard.loss * (r.guards || 0) : 1); // v12: knechten brengen hem (deels) terug
    if (r.plan.role === 'grup' && p !== 'TT') t = Math.max(t, { F: 60, H: 700, M: 1500, C: 600 }[p]);
    r.stageTime = Math.round(t);
  });
  // bonificaties
  if (p !== 'TT') [10, 6, 4].forEach((b, i) => { if (order[i]) order[i].bonus = (order[i].bonus || 0) + b; });

  // 4. tijdslimiet + groupetto + valpartijen
  const winTime = { F: 15000, H: 16200, HU: 15500, M: 18000, MU: 17000, C: 16200, TT: 2700, TTS: 900, TTL: 3000, TTM: 2400 }[sub];
  const out = [];
  all.forEach(r => {
    if (r.plan.role === 'grup' && !(p === 'TT' && cfg.ttSafe)) { // v14: in een tijdrit is rustig rijden geen groupetto: niemand valt zomaar buiten tijd
      const helpers = all.filter(h => h.plan.role === 'grup' && h.plan.protect === r.id).length;
      let risk = cfg.grupettoRisk[p]; if (r.stamina < 40) risk += 0.05; risk = Math.max(0.01, risk - 0.03 * helpers);
      if (rng() < risk) { r.out = 'buiten tijd'; out.push(r); }
    } else if (r.stageTime > winTime * cfg.timeLimitPct[p] && rng() < 0.5) { r.out = 'buiten tijd'; out.push(r); }
    if (!r.out && rng() < cfg.crashRisk[p] * (r.stamina < 30 ? 2 : 1)) { r.out = 'opgave'; out.push(r); }
  });
  log.out = out.map(r => ({ id: r.id, why: r.out }));
  order.sort((a, b) => a.stageTime - b.stageTime); // uitslag volgt de tijd (stabiel: bij gelijke tijd blijft de sprint/loting-volgorde)
  const finishers = order.filter(r => !r.out);

  // 5. stamina-verbruik
  // v21: hoe goed past het terrein bij de renner? (zijn kracht op dit soort rit tegenover de top van het peloton)
  const SF = cfg.staminaFit, fitRef = SF ? (() => { const v = all.filter(x => !x.out).map(x => basePerf(x, sub)).sort((a, b) => a - b); return v[v.length >> 1] || 1; })() : 1; // de middelste renner van het peloton: gemiddeld verandert het verbruik niet
  const fitOf = (r, role) => { if (!SF) return 1; const k = (SF.k[sub] ?? SF.k[p] ?? 0) * (role === 'grup' ? SF.grup : 1); return clamp(1 + k * (1 - basePerf(r, sub) / fitRef), SF.min, SF.max); };
  all.forEach(r => {
    const role = r.plan.role; let c;
    if (role === 'kopman') {
      c = C.prot * (1 - Math.min(cfg.maxProtReduction, 0.13 * r.support));
      const iso = cfg.isolation && cfg.isolation[p];
      if (iso) c *= 1 + (cfg.isolationStamina || 0) * markedFactor(r, state, p) * hard * (1 - Math.min(1, r.support / cfg.isolationNeed)); // zelf gaten dichtrijden kost extra
    }
    else if (role === 'knecht') c = C.knecht + r.used + (r.plan.protect ? 3 : 0);
    else if (role === 'vlucht') c = vlucht.includes(r) ? C.vlucht : C.knecht + 4;
    else if (role === 'vrij') c = C.vrij; else if (role === 'shadow') c = C.shadow; else if (role === 'beschermd') c = (cfg.protCost && cfg.protCost[p]) || C.grup + 2; else c = C.grup;
    if (r.bk) c += 3; // v16: knecht in de vlucht
    if (r.missed && role !== 'vlucht' && c != null) c += cfg.missFallback.cost; // v9: de mislukte poging kostte kracht
    // koershardheid: een rustige rit kost minder, een harde meer (de groupetto merkt het minder)
    c *= role === 'grup' ? 1 + (hardness - 1) * 0.5 : hardness;
    if (role === 'knecht' && (log.refused || []).includes(r.teamIdx)) c *= cfg.letReward || 1; // niet meewerken spaart de knechten
    const tl = tacLog.find(x => x.id === r.id);
    { const f = fitOf(r, role); c *= (role === 'kopman' || role === 'shadow' || role === 'vrij') ? Math.max(1, f) : f; } // v21: een sprinter in de bergen verbruikt veel meer dan een klimmer; wie voor de zege rijdt, krijgt geen korting
    if (tl && cfg.attack) { const ae = atkLog.find(x => x.id === r.id); if (ae) c += (ae.cost ?? (cfg.attack.cost[ae.m] || 0)) * (cfg.atkCostMult || 1); if (tl.reacted) c += cfg.attack.react || 0; }
    if (role === 'kopman' && (p === 'M' || p === 'H')) { const fi = finishers.indexOf(r); if (fi >= 0 && fi < 10) c += (cfg.leaderEffort || 0) * hardness; }
    r.stamina = clamp(r.stamina - c, 0, 100); r.lastCost = c;
    (r.hist ||= []).push({ no: stageNo, role: r.plan.role, st: Math.round(r.stamina), cost: Math.round(c) });
    if (!r.out && cfg.exhaustion) { const e = cfg.exhaustion.find(([lim]) => r.stamina < lim); if (e && rng() < e[1]) { r.out = 'opgave (uitgeput)'; out.push(r); } }
  });
  log.out = out.map(r => ({ id: r.id, why: r.out }));
  log.events = events;

  // 6. klassementspunten groen/bollen
  const gain = log.gain = {};
  const give = (r, key, pts) => { if (!r || !pts) return; r[key] += pts; (gain[r.id] ||= { green: 0, kom: 0 })[key] += pts; };
  const plan = pointsPlan(detail || { type: sub });
  ((cfg.greenFinish && cfg.greenFinish[p]) || plan.finishGreen).forEach((pt, i) => give(finishers[i], 'green', pt));
  const goalW = (r, g) => r.plan && r.plan.goal === g ? 1.3 : 1;
  const vl = vlucht.filter(r => !r.out);
  plan.sprints.forEach(s => {
    const inter = vl.slice().sort((a, b) => b.st.SPR * goalW(b, 'green') - a.st.SPR * goalW(a, 'green')).concat(finishers.filter(r => !vlucht.includes(r)).sort((a, b) => perf[b.id] * b.st.SPR - perf[a.id] * a.st.SPR));
    s.pts.forEach((pt, i) => give(inter[i], 'green', pt));
    (log.route ||= []).push({ km: s.km, kind: 'sprint', name: s.name, ids: inter.slice(0, 3).filter(Boolean).map(r => r.id) });
  });
  plan.climbs.forEach(c => {
    // beklimmingen onderweg: de vlucht pakt de punten (bergjagers eerst); de laatste klim beslissen de besten van de dag
    const order = (!c.decisive || (!c.finish && cfg.komBreakawayLastClimb && log.vluchtWon)) && vl.length ? vl.slice().sort((a, b) => b.st.CLB * goalW(b, 'kom') - a.st.CLB * goalW(a, 'kom')) : finishers;
    c.pts.forEach((pt, i) => give(order[i], 'kom', pt));
    (log.route ||= []).push({ km: c.km, kind: 'climb', cat: c.cat, finish: !!c.finish, ids: order.slice(0, 3).filter(Boolean).map(r => r.id) });
  });
  // strijdlust
  let comb = null;
  if (vlucht.length) { comb = vlucht.slice().sort((a, b) => (perf[b.id] + rng() * 0.3) - (perf[a.id] + rng() * 0.3))[0]; comb.combat++; }
  log.combat = comb ? comb.id : null;

  // 7. tijden optellen
  finishers.forEach(r => { r.gcTime += r.stageTime - (p !== 'TT' ? 0 : 0) - 0; });
  finishers.forEach(r => { if (r.bonus) { r.gcTime -= r.bonus; r.bonus = 0; } });
  // ploegenklassement: top 3 tijden
  teams.forEach(t => { const ts = t.riders.filter(r => !r.out).map(r => r.stageTime).sort((a, b) => a - b).slice(0, 3); t.dayTime = ts.reduce((a, b) => a + b, 0) + (3 - ts.length) * 3600; t.teamTime += t.dayTime; });
  log.teamDay = teams.map((t, i) => i).sort((a, b) => teams[a].dayTime - teams[b].dayTime);

  log.full = finishers.map(r => ({ id: r.id, gap: r.stageTime - finishers[0].stageTime, role: r.plan.role, goal: r.plan.goal || null }));
  log.top = log.full.slice(0, 20);
  log.vluchtRoles = vlucht.map(r => r.id);
  log.winnerRole = finishers[0].plan.role;
  return log;
}

// ---------- klassementen ----------
function classifications(state) {
  const alive = state.teams.flatMap(t => t.riders.filter(r => !r.out));
  return {
    gc: alive.slice().sort((a, b) => a.gcTime - b.gcTime),
    green: alive.slice().sort((a, b) => b.green - a.green),
    kom: alive.slice().sort((a, b) => b.kom - a.kom),
    team: state.teams.map((t, i) => i).sort((a, b) => state.teams[a].teamTime - state.teams[b].teamTime)
  };
}

// ---------- volledige ronde ----------

// ---------- spel: draft stap voor stap, daarna etappe per etappe ----------
function humanRoles(team, plan) {
  const roles = {};
  const alive = team.riders.filter(r => !r.out);
  alive.forEach(r => { const x = plan.roles[r.id] || { role: 'knecht' }; roles[r.id] = { role: x.role, protect: null, pos: 0, goal: x.role === 'vlucht' ? x.goal || null : null, defend: x.defend || null, fallback: x.role === 'vlucht' && ['k1', 'k', 'vrij', 'kopman'].includes(x.fallback) ? x.fallback : null }; });
  alive.forEach(r => { const x = plan.roles[r.id]; if (x && x.role === 'knecht' && x.protect && roles[x.protect] && (roles[x.protect].role === 'kopman' || roles[x.protect].role === 'beschermd' || roles[x.protect].role === 'vlucht')) { roles[r.id].protect = x.protect; roles[r.id].pos = x.pos || 9; } });
  // v16: een vluchter kan knecht zijn van een andere vluchter van de ploeg (geldt alleen als ze allebei in de vlucht zitten)
  alive.forEach(r => { const x = plan.roles[r.id]; if (x && x.role === 'vlucht' && x.vprotect && x.vprotect !== r.id && roles[x.vprotect] && roles[x.vprotect].role === 'vlucht') roles[r.id].vprotect = x.vprotect; });
  alive.forEach(r => { const x = plan.roles[r.id]; if (x && x.role === 'grup' && x.protect && roles[x.protect] && roles[x.protect].role === 'grup') roles[r.id].protect = x.protect; });
  const groups = {}; alive.forEach(r => { const pr = roles[r.id].protect; if (pr && roles[r.id].role === 'knecht') (groups[pr] ||= []).push(r.id); });
  Object.values(groups).forEach(ids => ids.sort((a, b) => roles[a].pos - roles[b].pos).forEach((id, i) => roles[id].pos = i + 1));
  return roles;
}
function aiPick(g, team) {
  const d = g.draft, pack = d.packs[(team + d.pick) % d.n], ro = d.rosters[team];
  const base = rosterValue(ro, g.cw, g.strategies[team], g.cfg.chem);
  let best = 0, bestV = -1;
  pack.forEach((r, k) => { const v = rosterValue(ro.concat(r), g.cw, g.strategies[team], g.cfg.chem) - base + g.rng() * 0.004; if (v > bestV) { bestV = v; best = k; } });
  return best;
}
function newGame(rawRiders, opts = {}) {
  const cfg = opts.config || DEFAULT_CONFIG;
  const rng = makeRng(opts.seed ?? Math.floor(Math.random() * 1e9));
  const riders = prepareRiders(rawRiders);
  const course = (opts.course && opts.course.length ? opts.course : generateCourse(cfg, rng)).map(x => typeof x === 'string' ? (x === 'REST' ? { type: 'REST' } : stageDetail(x, rng)) : x);
  if (cfg.weather) course.forEach(s => { if (s.type === 'REST' || s.weather) return; const f = FAM[s.type]; s.weather = { wind: f !== 'TT' && rng() < (cfg.weather.wind[f] || 0), rain: rng() < cfg.weather.rain }; });
  const strategies = opts.strategies ? opts.strategies.slice() : Array.from({ length: cfg.teams }, (_, i) => STRATEGIES[i % STRATEGIES.length]);
  shuffle(strategies, rng);
  const n = cfg.teams, per = cfg.ridersPerTeam;
  const sorted = riders.slice().sort((a, b) => b.spec - a.spec).slice(0, n * per);
  const tc = cfg.packTiers, tiers = {}; let i = 0;
  for (const k of ['A', 'B', 'C', 'D']) { tiers[k] = shuffle(sorted.slice(i, i + tc[k] * n), rng); tiers[k].forEach(r => r.tier = k); i += tc[k] * n; }
  const packs = [];
  for (let q = 0; q < n; q++) { const pack = []; for (const k of ['A', 'B', 'C', 'D']) for (let j = 0; j < tc[k]; j++) pack.push(tiers[k][q * tc[k] + j]); packs.push(pack); }
  const g = { raw: rawRiders, seed: opts.seed ?? null, scale: rawRiders.length && rawRiders[0].d ? 'co' : 'pct', cfg, rng, riders, course, strategies, cw: courseWeights(course), human: opts.humans ? (opts.humans[0] ?? -1) : opts.human ? 0 : -1, humans: new Set(opts.humans || (opts.human ? [0] : [])), names: opts.names || {}, colors: opts.colors || {}, phase: 'draft',
    draft: { mode: cfg.draftMode || 'pack', n, per, pick: 0, packs, rosters: Array.from({ length: n }, () => []), log: [] } };
  if (g.draft.mode === 'band' || g.draft.mode === 'stagger') {
    // willekeurige pool per spel: schijf k = n renners uit een venster van rangen, dus de ene keer doet Pogačar mee, de andere keer niet
    const all = riders.slice().sort((a, b) => b.spec - a.spec), W = cfg.bandWindow || 40;
    const bands = [];
    for (let k = 0; k < per; k++) { const win = shuffle(all.slice(k * W, (k + 1) * W), rng).slice(0, (k ? cfg.bandSizeLater : cfg.bandSize) || cfg.bandSize || n); win.forEach(r => r.tier = k + 1); bands.push(win.sort((a, b) => b.spec - a.spec)); }
    Object.assign(g.draft, { bands, band: bands[0].slice(), round: 0, turn: 0, posSum: new Array(n).fill(0), order: shuffle(Array.from({ length: n }, (_, i) => i), rng) });
    const bo = cfg.bandOrder || 'snake', o = g.draft.order;
    if (bo === 'random') g.draft.orders = Array.from({ length: per }, (_, k) => k ? shuffle(o.slice(), rng) : o);
    if (bo === 'rotate') g.draft.orders = Array.from({ length: per }, (_, k) => { const s = Math.round(k * n / per * 3) % n; const x = o.slice(s).concat(o.slice(0, s)); return k % 2 ? x.reverse() : x; });
    if (g.draft.mode === 'stagger') Object.assign(g.draft, { spacks: bands.map(b => b.slice()), start: bands.map((_, k) => Math.round(k * n / per)), t: 0, k: 0, current: null });
  }
  if (g.draft.mode === 'shuffle') {
    // sets van gelijke opbouw: toppers, middenmoters en knechten, ingedeeld op spelwaarde (gemeten punten) met wat toeval op de grenzen
    const S = cfg.shuffleSet, val = r => (r.ev != null ? r.ev : r.spec * 300) * Math.exp(S.jitter * gauss(rng));
    const all = riders.map(r => [r, val(r)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    // een grote ronde, niet altijd de Tour: de toppers worden geloot uit een ruimere groep, wie niet geloot wordt, rijdt niet mee
    const nt = S.top * n, nm = S.mid * n, nl = S.low * n, tp = Math.round(nt * (S.topPool || 1)), mp = Math.round(nm * S.midPool);
    const top = shuffle(all.slice(0, tp), rng).slice(0, nt).sort((a, b) => all.indexOf(a) - all.indexOf(b));
    const mid = shuffle(all.slice(tp, tp + mp), rng).slice(0, nm);
    const used = new Set(top.concat(mid));
    const low = shuffle(all.slice(tp).filter(r => !used.has(r)), rng).slice(0, nl); // knechten: uit alle overige renners, zodat iedereen in de lijst kans maakt
    top.forEach(r => r.tier = 1); mid.forEach(r => r.tier = 2); low.forEach(r => r.tier = 3);
    // eerlijk verdelen: elke laag van sterk naar zwak in slangvolgorde over de sets, en de sets met de sterkste toppers krijgen de zwakste rest
    const sets = Array.from({ length: n }, () => []), vOf = r => r.ev != null ? r.ev : r.spec * 300, sum = x => x.reduce((a, r) => a + vOf(r), 0);
    top.forEach((r, i) => { const k = Math.floor(i / n), q = i % n; sets[k % 2 ? n - 1 - q : q].push(r); });
    for (const layer of [mid, low]) layer.slice().sort((x, y) => vOf(y) - vOf(x)).forEach(r => { const open = sets.filter(x => x.length < (layer === mid ? S.top + S.mid : S.top + S.mid + S.low)); open.sort((x, y) => sum(x) - sum(y)); open[0].push(r); });
    shuffle(sets, rng);
    Object.assign(g.draft, { mode: 'shuffle', per: S.top + S.mid + S.low, sets, seat: shuffle(Array.from({ length: n }, (_, i) => i), rng), round: 0, chosen: {}, pick: 0 });
    g.draft.seen = {}; g.draft.seat.forEach((t, s) => g.draft.seen[t] = [s]); // welke sets elke ploeg al voor zich had
  }
  return g;
}
// v6: welke set ligt deze ronde voor een ploeg (de sets schuiven elke ronde één plaats door)
function setFor(d, team) { if (d.assign) return d.sets[d.assign[team]]; const s = d.seat.indexOf(team); return d.sets[((s - d.round) % d.n + d.n) % d.n]; }
// spelers die deze ronde nog moeten kiezen
function draftWaiting(g) {
  const d = g.draft; if (g.phase !== 'draft') return [];
  if (d.mode === 'shuffle') return [...g.humans].filter(t => d.chosen[t] == null).sort((a, b) => a - b);
  const t = draftTurn(g); return t != null && g.humans.has(t) ? [t] : [];
}
// de renners waaruit een ploeg nu kan kiezen
function draftOptions(g, team) { const d = g.draft; return d.mode === 'shuffle' ? setFor(d, team) : d.mode === 'band' ? d.band : humanPack(g); }
// een keuze van een speler (riderId of 'auto'); round: voor welke ronde de keuze bedoeld was
function draftSubmit(g, team, riderId, round) {
  const d = g.draft;
  if (d.mode !== 'shuffle') return draftAdvance(g, riderId);
  if (g.phase !== 'draft' || (round != null && round !== d.round) || !g.humans.has(team) || d.chosen[team] != null) return;
  if (riderId !== 'auto' && !setFor(d, team).some(r => r.id === riderId)) return;
  d.chosen[team] = riderId;
  if (draftWaiting(g).length === 0) shuffleRound(g);
}
// iedereen heeft gekozen: alle keuzes tegelijk uitvoeren, dan schuiven de sets door
function shuffleRound(g) {
  const d = g.draft;
  const picks = Array.from({ length: d.n }, (_, team) => { const set = setFor(d, team), c = d.chosen[team]; const k = c != null && c !== 'auto' ? set.findIndex(r => r.id === c) : -1; return [team, set, k < 0 ? aiPickFrom(g, team, set) : k]; });
  picks.forEach(([team, set, k]) => { const r = set.splice(k, 1)[0]; d.rosters[team].push(r); d.log.push({ round: d.round, team, id: r.id }); });
  d.round++; d.pick = d.round; d.chosen = {};
  if (d.round >= d.per) { startTour(g); return; }
  // 'balance': de zwakste ploeg krijgt de sterkste overgebleven set (wat je ziet, blijft een set; de volgorde is onzichtbaar)
  if (g.cfg.shuffleSet.assign === 'balance') {
    const vOf = r => r.ev != null ? r.ev : r.spec * 300, sv = x => x.reduce((a, r) => a + vOf(r), 0);
    const teams = Array.from({ length: d.n }, (_, t) => t).sort((a, b) => sv(d.rosters[a]) - sv(d.rosters[b]) || g.rng() - 0.5);
    const best = x => Math.max(0, ...x.map(vOf)) + 0.1 * sv(x); // je kiest er één: de beste renner telt het meest
    const sets = d.sets.map((x, i) => i).sort((a, b) => best(d.sets[b]) - best(d.sets[a]));
    if (!g.cfg.shuffleSet.noRepeat) { d.assign = {}; teams.forEach((t, i) => d.assign[t] = sets[i]); }
    else {
      // v7: nooit een set die je al eens voor je had. Zwakste ploeg eerst, elk kiest de sterkste set die hij nog niet zag;
      // lukt dat niet meer, dan schuift een sterkere ploeg door naar zijn volgende keuze (er bestaat altijd een oplossing)
      const seen = d.seen, fixed = {}, taken = new Set();
      // kunnen de ploegen die nog niets kregen elk een eigen, nieuwe set krijgen? (matching)
      const feasible = rest => { const owner = {}; const aug = (t, vis) => { for (const q of sets) { if (taken.has(q) || seen[t].includes(q) || vis.has(q)) continue; vis.add(q); if (owner[q] == null || aug(owner[q], vis)) { owner[q] = t; return true; } } return false; }; return rest.every(t => aug(t, new Set())); };
      teams.forEach((t, i) => {
        const rest = teams.slice(i + 1);
        for (const q of sets) { if (taken.has(q) || seen[t].includes(q)) continue; taken.add(q); if (feasible(rest)) { fixed[t] = q; break; } taken.delete(q); }
      });
      d.assign = {}; teams.forEach(t => { d.assign[t] = fixed[t]; seen[t].push(fixed[t]); });
    }
  }
}
function bandOrder(d) { return d.orders ? d.orders[d.round] : d.round % 2 === 0 ? d.order : d.order.slice().reverse(); }
function aiPickFrom(g, team, pool) {
  const ro = g.draft.rosters[team], base = rosterValue(ro, g.cw, g.strategies[team], g.cfg.chem);
  let best = 0, bestV = -1;
  pool.forEach((r, k) => { const v = rosterValue(ro.concat(r), g.cw, g.strategies[team], g.cfg.chem) - base + g.rng() * 0.004; if (v > bestV) { bestV = v; best = k; } });
  return best;
}
// schijf-draft: AI kiest tot de mens aan de beurt is (of tot het einde); geef humanRiderId mee om de mens te laten kiezen
function draftAdvance(g, humanRiderId) {
  const d = g.draft;
  if (d.mode === 'stagger') {
    // alle schijfpakketten schuiven tegelijk één plaats op; wie een pakket voor zich heeft, kiest
    while (g.phase === 'draft') {
      if (d.k >= d.per) { d.k = 0; d.t++; if (d.t >= d.n) { startTour(g); return; } }
      const k = d.k, seat = (d.start[k] + d.t) % d.n, team = d.order[seat], pack = d.spacks[k];
      let idx;
      if (g.humans.has(team)) { d.current = k; if (humanRiderId == null) return; idx = pack.findIndex(r => r.id === humanRiderId); if (idx < 0) return; humanRiderId = null; d.current = null; }
      else idx = aiPickFrom(g, team, pack);
      const r = pack.splice(idx, 1)[0]; d.rosters[team].push(r); d.log.push({ round: k, team, id: r.id, t: d.t });
      d.pick = d.rosters[g.human >= 0 ? g.human : 0].length;
      d.k++;
    }
    return;
  }
  while (g.phase === 'draft') {
    const team = bandOrder(d)[d.turn];
    let k;
    if (g.humans.has(team)) { if (humanRiderId == null) return; k = humanRiderId === 'auto' ? aiPickFrom(g, team, d.band) : d.band.findIndex(r => r.id === humanRiderId); if (k < 0) return; humanRiderId = null; }
    else k = aiPickFrom(g, team, d.band);
    const r = d.band.splice(k, 1)[0]; d.rosters[team].push(r); d.log.push({ round: d.round, team, id: r.id }); if (d.posSum) d.posSum[team] += d.turn + 1;
    d.turn++;
    if (d.turn >= d.n) {
      d.round++; d.turn = 0; d.pick = d.round; if (d.round >= d.per) { startTour(g); return; }
      // niet-gekozen renners blijven in de pool en komen bij de nieuwe schijf
      d.band = (g.cfg.carryOver ? d.band : []).concat(d.bands[d.round]).sort((a, b) => b.spec - a.spec);
      // kiesvolgorde: wie tot nu toe het laatst aan de beurt kwam, kiest nu eerst
      if (g.cfg.bandOrder === 'positions') (d.orders ||= [d.order])[d.round] = d.order.slice().sort((a, b) => d.posSum[b] - d.posSum[a] || g.rng() - 0.5);
      // dynamisch: wie tot nu toe de zwakste renners koos, kiest in de volgende ronde eerst
      if (g.cfg.bandOrder === 'dynamic') {
        // zwakste ploeg eerst, maar wie de vorige ronde laat koos schuift op: niemand blijft ronde na ronde achteraan
        const prev = bandOrder({ ...d, round: d.round - 1 }), pos = t => prev.indexOf(t) / (d.n - 1);
        const meas = t => g.cfg.orderBy === 'roster' ? rosterValue(d.rosters[t], g.cw, null, g.cfg.chem) : teamStrength(d.rosters[t], g.cw);
        const vals = d.order.map(meas), lo = Math.min(...vals), hi = Math.max(...vals) || 1;
        const val = t => (meas(t) - lo) / (hi - lo || 1);
        const w = g.cfg.orderMemory ?? 0.6;
        (d.orders ||= [d.order])[d.round] = d.order.slice().sort((a, b) => (val(a) - w * pos(a)) - (val(b) - w * pos(b)));
      }
    }
  }
}
function draftRound(g, humanRiderId) {
  const d = g.draft;
  if (d.mode === 'shuffle') { if (!g.humans.size) shuffleRound(g); return; }
  if (d.mode === 'band' || d.mode === 'stagger') { draftAdvance(g, humanRiderId); if (g.phase === 'draft' && humanRiderId == null && !g.humans.size) draftAdvance(g); return; }
  for (let team = 0; team < d.n; team++) {
    const pack = d.packs[(team + d.pick) % d.n];
    let k = g.humans.has(team) ? pack.findIndex(r => r.id === humanRiderId) : -1;
    if (k < 0) k = aiPick(g, team);
    d.rosters[team].push(pack.splice(k, 1)[0]);
  }
  d.pick++;
  if (d.pick >= d.per) startTour(g);
}
// wie is er aan de beurt in de schijf-draft?
function draftTurn(g) { const d = g.draft; return g.phase === 'draft' && d.mode === 'band' ? bandOrder(d)[d.turn] : null; }
function humanPack(g) { const d = g.draft; return d.mode === 'shuffle' ? setFor(d, g.human) : d.mode === 'stagger' ? (d.current != null ? d.spacks[d.current] : []) : d.mode === 'band' ? d.band : d.packs[(g.human + d.pick) % d.n]; }
// vaste AI-ploegen: verzonnen namen en vaste kleuren (truikleur, tweede kleur)
const AI_TEAMS = [
  ['Melaer - Ter Linde', '#22c55e', '#d7262e'], ['PC Tools - Curtres', '#e000e0', '#1f2937'], ['Tuinen Bavo Cycling', '#2f5d1f', '#d9c8a0'], ['Disney Magic', '#6b21a8', '#ffffff'],
  ['Marlboro Gold', '#c9a227', '#f5f5f5'], ['KoffieRuis Rockets', '#7cc6f2', '#3b2416'], ['Plopsa Cycling', '#e3061b', '#ffd400'], ['Quinoa - QuickStep', '#ff6fb5', '#0b3d91'],
  ['Bluebike - Watergroep', '#00a9e0', '#ffffff'], ['GT Protections', '#ff7a00', '#1a1a1a'], ['Topsport De Wilg', '#000080', '#ffffff'], ['Denksport - Danone', '#808080', '#1e3a8a'],
  ['Cristal Alken-Maes', '#f5f5f5', '#d50000'], ['Sportwereld - De Ton', '#c0e080', '#0b1f4b'], ['Tuilter Trappers', '#84cc16', '#1a1a1a'], ['Durex - De Voorzorg', '#4f46e5', '#ffffff'],
  ['Lego Bricks', '#ffd500', '#d01012'], ['Prijsstunter.Online', '#111111', '#39ff14'], ['Lotus - Biscoff', '#b5651d', '#d7262e'], ['Tampax - IKEA', '#0058a3', '#ffda1a']
].map(([name, color, color2]) => ({ name, color, color2 }));
// v20: verwachte punten per ploeg (met renner-plafond, zonder factor): het gemiddelde van cfg.expect.sims simulaties
// van de ronde met precies de gedrafte ploegen en het parcours van dit spel. Elke simulatie heeft haar eigen vaste seed,
// dus de uitkomst is altijd dezelfde (de server bewaart ze toch, zodat ze maar één keer berekend wordt).
function expectTeams(g) {
  const X = g.cfg.expect, cfg2 = { ...g.cfg, expect: null, handicap: { perSd: 0, max: 0 } }, rosters = g.draft.rosters, sum = new Array(rosters.length).fill(0);
  const base = (g.seed ?? 1) >>> 0;
  for (let m = 0; m < X.sims; m++) {
    const g2 = newGame(g.raw, { seed: (base * 31 + m * 7919 + 1) >>> 0, config: cfg2, course: JSON.parse(JSON.stringify(g.course)) });
    g2.draft = { ...g2.draft, rosters: JSON.parse(JSON.stringify(rosters)) };
    startTour(g2); while (g2.phase === 'tour') nextStage(g2);
    g2.teams.forEach((t, i) => { sum[i] += t.raw; });
  }
  return sum.map(v => Math.round(v / X.sims * 10) / 10); // afgerond, zodat de bewaarde waarde precies dezelfde factor geeft
}
function startTour(g) {
  const { cfg, rng, course, strategies } = g, rosters = g.draft.rosters;
  const teams = rosters.map((rs, i) => ({
    idx: i, name: g.names[i] || (i === g.human && g.humans.size === 1 ? 'Jouw ploeg' : AI_TEAMS[i % 20].name), color: (g.colors[i] || [])[0] || AI_TEAMS[i % 20].color, color2: (g.colors[i] || [])[1] || AI_TEAMS[i % 20].color2, human: g.humans.has(i), strategy: strategies[i], gels: cfg.gel.perTeam, teamTime: 0, ledger: [],
    points: { stage: 0, gcDaily: 0, greenDaily: 0, komDaily: 0, combat: 0, gcFinal: 0, greenFinal: 0, komFinal: 0, superComb: 0, team: 0 },
    riders: rs.map(r => ({ ...r, teamIdx: i, stamina: 100, gcTime: 0, green: 0, kom: 0, combat: 0, out: null, stageWins: 0 }))
  }));
  const byId = {}; teams.forEach(t => t.riders.forEach(r => byId[r.id] = r));
  const state = { cfg, rng, teams, byId, gcLeader: null, gcTop: new Set(), gcTop10: new Set(), flatCount: course.filter(s => s.type === 'F').length };
  chooseGoals(state);
  teams.forEach(t => { t.goalsStart = goalsLabel(t.goals); t.total = 0; t.raw = 0; });
  // verwachtingsfactor: wie de sterkste ploeg draftte, krijgt iets minder per punt; wie de zwakste draftte, iets meer
  // volgens hoe ver je ploeg boven of onder het gemiddelde ligt (in standaardafwijkingen), begrensd op ±max
  const HC = typeof cfg.handicap === 'number' ? { perSd: cfg.handicap, max: 0.12 } : (cfg.handicap || { perSd: 0, max: 0 });
  if (cfg.expect) { // v20: de verwachting is gemeten: de ronde wordt na de draft een aantal keer gesimuleerd met precies deze ploegen op dit parcours
    const ex = g.expectVals && g.expectVals.length === teams.length ? g.expectVals : expectTeams(g), avg = ex.reduce((a, b) => a + b, 0) / ex.length, X = cfg.expect;
    ex.map((v, i) => [i, v]).sort((a, b) => b[1] - a[1]).forEach(([ti, v], rk) => { const t = teams[ti]; t.strengthRank = rk + 1; t.expect = Math.round(v); t.factor = Math.round(clamp(Math.pow(avg / Math.max(1, v), X.alpha), X.lo, X.hi) * 100) / 100; });
    g.expectVals = ex;
  } else {
  const str = teams.map(t => cfg.strengthBy === 'ev' ? teamValue(rosters[t.idx]) : teamStrength(rosters[t.idx], g.cw)), mean = str.reduce((a, b) => a + b, 0) / str.length, sd = Math.sqrt(str.reduce((a, b) => a + (b - mean) ** 2, 0) / str.length) || 1;
  str.map((v, i) => [i, v]).sort((a, b) => b[1] - a[1]).forEach(([ti, v], rk) => { teams[ti].strengthRank = rk + 1; teams[ti].factor = Math.round(clamp(HC.from != null ? 1 - HC.perSd * Math.max(0, (v - mean) / sd - HC.from) : 1 - HC.perSd * (v - mean) / sd, 1 - HC.max, HC.from != null ? 1 : 1 + HC.max) * 100) / 100; }); // v13: met 'from' alleen een straf voor uitschieters, geen bonus
  }
  Object.assign(g, { phase: 'tour', teams, byId, state, stages: [], stageNo: 0, ci: 0 });
}
// v10: ploegwaarde voor de verwachtingsfactor: de som van de gemeten punten (ev) van de renners. Die meting houdt al rekening met de rol:
// een tweede sprinter die lead-out rijdt, haalt zelf bijna geen punten en telt dus ook bijna niet mee (zo blijft de factor eerlijk voor een ploeg met een trein)
function teamValue(roster) { return roster.reduce((a, r) => a + (r.ev != null ? r.ev : r.spec * 300), 0); }
// totaal van een ploeg; renner-plafond: punten van één renner boven het plafond tellen maar gedeeltelijk mee
function teamTotal(cfg, t) {
  t.total = Object.values(t.points).reduce((a, b) => a + b, 0);
  const cap = cfg.riderCap;
  t.capCut = cap ? Math.round(t.riders.reduce((s, r) => s + Math.max(0, (r.mpts || 0) - cap.from), 0) * (1 - cap.factor)) : 0;
  t.total -= t.capCut;
  t.raw = t.total; t.total = Math.round(t.raw * (t.factor || 1)); // gewogen met de verwachtingsfactor
  return t.total;
}
function addPts(g, ti, key, pts, no, rid) { if (!pts) return; const t = g.teams[ti]; if (rid != null && g.byId[rid]) { const rr = g.byId[rid]; rr.mpts = (rr.mpts || 0) + pts; (rr.mptsBy ||= {})[key] = (rr.mptsBy[key] || 0) + pts; } t.points[key] += pts; let row = t.ledger.find(x => x.no === no); if (!row) t.ledger.push(row = { no }); row[key] = (row[key] || 0) + pts; }
// volgende etappe (rustdagen worden automatisch afgehandeld). humanPlan = { roles: {id: {role, protect, pos}}, gels: [ids], work: 'auto'|'never'|'always' }
function nextStage(g, humanPlan) {
  const { cfg, teams, byId, state, course } = g;
  // één plan (voor g.human) of een kaart { ploegindex: plan } voor meerdere spelers
  const plans = !humanPlan ? {} : humanPlan.roles ? (g.human >= 0 ? { [g.human]: humanPlan } : {}) : humanPlan;
  while (g.ci < course.length && course[g.ci].type === 'REST') {
    // rustdag: volledig rusten, de volgende rit verkennen, of een aanval voorbereiden
    const next = course.slice(g.ci).find(s => s.type !== 'REST'), nf = next ? FAM[next.type] : null;
    teams.forEach(t => {
      let ch = 'rust';
      if (t.human && plans[t.idx]) ch = plans[t.idx].rest || 'rust';
      else if (cfg.rest) { if ((t.goals.gc || t.goals.gcPlace) && (nf === 'M' || nf === 'TT') && g.rng() < 0.5) ch = 'verken'; else if (!t.goals.gc && (nf === 'H' || nf === 'M') && g.rng() < 0.3) ch = 'aanval'; }
      const R = (cfg.rest && cfg.rest[ch]) || { rec: 1 };
      t.restBonus = ch === 'rust' ? null : ch;
      t.riders.forEach(r => { if (!r.out) r.stamina = clamp(r.stamina + cfg.recoveryRestDay * R.rec, 0, 100); });
    });
    g.stages.push({ rest: true, choices: teams.map(t => t.restBonus || 'rust') }); g.ci++;
  }
  if (g.ci >= course.length) { finishTour(g); return null; }
  const stg = course[g.ci++], p = stg.type, stageNo = ++g.stageNo;
  state.humanPlans = plans;
  reviewGoals(state, stageNo);
  const prevGc = state.gcLeader;
  const log = simStage(state, stageNo, p, stg);
  log.detail = stg;
  log.baseTime = Math.round((stg.km || 180) / (AVG_SPEED[p] || 40) * 3600);
  g.baseTime = (g.baseTime || 0) + log.baseTime;
  const mult = (cfg.stageMult && cfg.stageMult[FAM[p]]) || 1;
  const scale = (cfg.stagePointsByType && cfg.stagePointsByType[FAM[p]]) || cfg.stagePoints;
  log.top.forEach((x, i) => { x.pts = Math.round((scale[i] || 0) * mult); addPts(g, byId[x.id].teamIdx, 'stage', x.pts, stageNo, x.id); });
  byId[log.top[0].id].stageWins++;
  if (cfg.teamDaily && p !== 'F') log.teamDay.slice(0, cfg.teamDaily.length).forEach((ti, i) => addPts(g, ti, 'team', cfg.teamDaily[i], stageNo));
  const cb = cfg.daily.combativity; if (log.combat) addPts(g, byId[log.combat].teamIdx, 'combat', typeof cb === 'number' ? cb : (cb[FAM[p]] || 0), stageNo, log.combat);
  const cl = classifications(state);
  state.gcLeader = cl.gc[0].id;
  if (stageNo >= 2) { state.gcTop = new Set(cl.gc.slice(0, 15).map(r => r.id)); state.gcTop10 = new Set(cl.gc.slice(0, 10).map(r => r.id)); }
  cl.gc.slice(0, 10).forEach((r, i) => addPts(g, r.teamIdx, 'gcDaily', cfg.daily.gc[i], stageNo, r.id));
  cl.green.filter(r => r.green > 0).slice(0, 10).forEach((r, i) => addPts(g, r.teamIdx, 'greenDaily', cfg.daily.green[i], stageNo, r.id));
  cl.kom.filter(r => r.kom > 0).slice(0, 10).forEach((r, i) => addPts(g, r.teamIdx, 'komDaily', cfg.daily.kom[i], stageNo, r.id));
  log.leaders = { gc: cl.gc[0].id, green: cl.green[0].id, kom: cl.kom[0].id };
  state.greenLeader = cl.green[0].id;
  state.komLeader = cl.kom[0].kom > 0 ? cl.kom[0].id : null;
  // volledig klassement na deze rit (alleen voor de weergave: plaats en achterstand per renner)
  log.gcAfter = cl.gc.map(r => [r.id, r.gcTime - cl.gc[0].gcTime]);
  log.standings = { gc: cl.gc.slice(0, 5).map(r => ({ id: r.id, gap: r.gcTime - cl.gc[0].gcTime })), green: cl.green.slice(0, 3).map(r => ({ id: r.id, v: r.green })), kom: cl.kom.slice(0, 3).map(r => ({ id: r.id, v: r.kom })) };
  log.goals = teams.map(t => goalsLabel(t.goals));
  log.story = buildStory(g, log, prevGc);
  if (g.humans.size > 1) { log.stories = {}; g.humans.forEach(ti => log.stories[ti] = buildStory(g, log, prevGc, ti)); }
  teams.forEach(t => t.restBonus = null);
  g.stages.push(log);
  teams.forEach(t => t.riders.forEach(r => { if (!r.out) r.stamina = clamp(r.stamina + cfg.recoveryNight + cfg.recoveryStatMax * r.rec, 0, 100); }));
  teams.forEach(t => teamTotal(cfg, t));
  if (!course.slice(g.ci).some(s => s.type !== 'REST')) finishTour(g);
  return log;
}
function upcomingStage(g) { let i = g.ci; while (i < g.course.length && g.course[i].type === 'REST') i++; return i < g.course.length ? { stage: g.course[i], restBefore: i > g.ci, no: g.stageNo + 1 } : null; }
// ---------- koersverslag: wat er gebeurde en waarom ----------
const fmtS = x => x < 60 ? `${x} s` : `${Math.floor(x / 60)}'${String(x % 60).padStart(2, '0')}"`;
const TAC_NAME = {
  F: { vroeg: 'een late aanval vóór de sprint', slot: 'een lange sprint', wacht: 'in het wiel wachten', afdaling: 'een aanval' },
  M: { vroeg: 'een vroege aanval op de voorlaatste klim', slot: 'een aanval op de slotklim', wacht: 'in het wiel wachten', afdaling: 'een aanval in de afdaling' },
  X: { vroeg: 'een vroege aanval', slot: 'een aanval in de finale', wacht: 'in het wiel wachten', afdaling: 'een aanval in de afdaling' }
};
const atkPhrase = (a, p) => a.joined ? 'sprong naar de kopgroep' : a.kind === 'climb' ? 'viel aan op de ' + CAT_TXT(a.cat) : a.kind === 'descent' ? 'viel aan in de afdaling van de ' + CAT_TXT(a.cat) : a.kind === 'fin' ? 'viel aan op de slotklim' : a.kind === 'flat' ? 'ging er van ver vandoor' : 'viel aan in de laatste kilometers';
function buildStory(g, log, prevGc, viewer = g.human) {
  const { byId, teams } = g, p = log.profile, out = [];
  const nm = id => byId[id].name, tn = ti => teams[ti].name, mineR = id => byId[id].teamIdx === viewer, mineT = ti => ti === viewer;
  const add = (txt, me, tz) => out.push(tz ? { t: txt, me: !!me, tz } : { t: txt, me: !!me }), out_ = out;
  const list = ids => { const n = ids.map(nm); return n.length <= 1 ? n.join('') : n.slice(0, -1).join(', ') + ' en ' + n[n.length - 1]; };
  const tl = tis => { const n = tis.map(tn); return n.length <= 1 ? n.join('') : n.slice(0, -1).join(', ') + ' en ' + n[n.length - 1]; };
  const W = log.weather || {};
  if (p === 'TT') {
    if (W.rain) add('De tijdrit werd in de regen gereden.');
  } else {
    if (W.wind || W.rain) add((W.wind && W.rain ? 'Regen en zijwind' : W.wind ? 'Zijwind' : 'Regen') + (W.wind && W.rain ? ' maakten' : ' maakte') + ' het een nerveuze dag.');
    // v17: tegenhouden en meespringen bij de vluchtvorming
    const blk = (log.blocked || []).filter(b => b.ok);
    const blkMine = blk.filter(b => mineT(b.team) || mineR(b.id));
    if (blk.length) { const b = blkMine[0] || blk[0], who = [...new Set(blk.filter(x => x.team === b.team).map(x => x.id))]; add(`Het duurde lang voor de vlucht vertrok: ${tn(b.team)} hield ${list(who.slice(0, 3))} in bedwang.`, mineT(b.team) || who.some(mineR)); }
    (log.blocked || []).filter(b => b.ok === false && mineT(b.team)).slice(0, 2).forEach(b => add(`${nm(b.id)} glipte toch weg, ondanks het werk van ${tn(b.team)}.`, true));
    (log.followed || []).filter(f => mineR(f.id) || mineR(f.target)).forEach(f => add(f.ok ? `${nm(f.id)} sprong mee toen ${nm(f.target)} in de vlucht ging.` : `${nm(f.id)} probeerde mee te springen met ${nm(f.target)}, maar raakte er niet bij.`, mineR(f.id)));
    (log.boxed || []).filter(mineR).slice(0, 2).forEach(id => add(`${nm(id)} zat in de finale ingesloten en kon zijn sprint niet voluit rijden. Een sterkere trein houdt hem beter uit de problemen.`, true)); // v21
    const v = log.vlucht;
    if (v.length) {
      const shown = v.slice(0, 5), rest = v.length - shown.length;
      add(v.length === 1 ? `${nm(v[0])} reed alleen weg.` : `Na een snelle start ontsnapten ${v.length} renners: ${shown.map(nm).join(', ')}${rest ? ' en nog ' + rest + (rest > 1 ? ' anderen' : ' andere') : ''}.`.replace(/, ([^,]*)\.$/, rest ? ', $1.' : ' en $1.'), v.some(mineR));
      (log.defend || []).filter(d => d.joined).forEach(d => add(`${nm(d.id)} sprong mee om de bollentrui te verdedigen tegen ${nm(d.threat)}.`, mineR(d.id)));
      (log.takeover || []).filter(x => mineR(x.to) || mineR(x.from)).forEach(x => add(`${nm(x.from)} ${x.why === 'waaier' ? 'zat in de tweede waaier' : 'had pech'}; de ploeg reed verder voor schaduwkopman ${nm(x.to)}.`, true));
      (log.missed || []).filter(m => mineR(m.id)).slice(0, 3).forEach(m => add(`${nm(m.id)} probeerde mee te springen maar zat er niet bij; hij ${({ k1: 'werd eerste knecht', k: 'sloot aan bij de knechten', vrij: 'reed voor eigen kans', kopman: 'werd weer kopman' })[m.to] || 'reed verder in het peloton'}.`, true));
      if (log.workers.length) {
        const ch = log.workers.filter(ti => log.workMode[ti] !== 'control'), ct = log.workers.filter(ti => log.workMode[ti] === 'control');
        if (ch.length) add(`${tl(ch)} ${ch.length > 1 ? 'reden' : 'reed'} achter de vlucht.`, ch.some(mineT));
        if (ct.length) add(`${tl(ct)} hield${ct.length > 1 ? 'en' : ''} het gat onder controle.`, ct.some(mineT));
      } else add('Niemand wilde het peloton op kop leiden.');
      (log.refused || []).forEach(ti => add(`${tn(ti)} liet het werk aan de anderen en spaarde de knechten.`, mineT(ti)));
    }
    const hardTeams = (log.racePlans || []).map((x, i) => [x, i]).filter(([x]) => x === 'hard_vroeg' || x === 'hard_laat');
    if (hardTeams.length) add(`${tl(hardTeams.map(x => x[1]))} ${hardTeams.length > 1 ? 'maakten' : 'maakte'} de koers hard${hardTeams.some(x => x[0] === 'hard_vroeg') ? (p === 'C' ? ' vanaf de eerste kasseistrook' : p === 'M' ? ' vanaf de eerste klim' : ' vanaf de eerste helling') : ' in de finale'}.`, hardTeams.some(x => mineT(x[1])));
    if (log.hardness != null) add(log.hardness >= 1.2 ? 'Het werd een zware koers: veel knechten moesten vroeg lossen.' : log.hardness <= 0.85 ? (v.length && log.vluchtWon ? 'In het peloton bleef het lang rustig; de vlucht kreeg vrij spel.' : 'Het peloton reed lang rustig; alles werd in de finale beslist.') : 'Er werd stevig doorgereden, zonder dat de koers ontplofte.');
    if (log.echelon) {
      const c = log.echelon.caught.filter(id => ['kopman', 'shadow', 'vrij', 'beschermd'].includes(byId[id].plan.role) || mineR(id));
      add(`In de zijwind brak het peloton in waaiers. ${c.length ? 'In de tweede groep: ' + list(c.slice(0, 6)) + (c.length > 6 ? ' en anderen' : '') + ` (${Math.round(log.echelon.gap)} s verloren).` : 'Alle kopmannen zaten mee vooraan.'}`, c.some(mineR));
      const fr = log.choices.map((c, i) => c.front ? i : -1).filter(i => i >= 0);
      if (fr.includes(viewer)) add('Jouw ploeg reed vooraan in de wind.', true);
    }
    if (v.length) add(log.vluchtWon ? 'De vlucht bleef voor tot aan de streep.' : 'De vlucht werd voor de finale ingelopen.', v.some(mineR));
    // finale: het verhaal volgt de uitslag (tijden), niet de dobbelsteen achter de aanval
    const F = log.full, posOf = id => F.findIndex(y => y.id === id), gapOf = id => { const x = F.find(y => y.id === id); return x ? x.gap : null; };
    const groupOf = i => F.filter(y => Math.abs(y.gap - F[i].gap) <= 2).length;
    const firstGroup = F.filter(y => y.gap <= 2).length, secondGap = F[firstGroup] ? F[firstGroup].gap : 0;
    const MN = p === 'F' ? { slot: 'ging de sprint van ver aan', laatste: 'viel aan vlak voor de sprint' } : { eerste: p === 'M' ? 'viel al aan op de eerste klim' : p === 'C' ? 'viel al aan op de eerste kasseistrook' : 'viel al aan op de eerste helling', voorlaatste: p === 'M' ? 'viel aan op de voorlaatste klim' : p === 'C' ? 'viel aan op de voorlaatste kasseistrook' : 'viel aan op de voorlaatste helling', slot: p === 'M' ? 'viel aan op de slotklim' : p === 'C' ? 'viel aan in de finale' : 'viel aan op de laatste helling', laatste: 'viel aan in de laatste kilometers' };
    const top = F.slice(0, 8).map(x => x.id), top3 = F.slice(0, 3).map(x => x.id);
    const told = new Set();
    (log.attacks || []).filter(a => top3.includes(a.id) || mineR(a.id) || a.followers.some(mineR) || (top.includes(a.id) && a.followers.some(id => top3.includes(id)))).slice(0, 4).forEach(a => {
      const i = posOf(a.id); if (i < 0) return;
      const t = `${nm(a.id)} ${a.kind ? atkPhrase(a, p) : MN[a.m] || 'viel aan'}`;
      let re = '';
      if (a.followers.length) re += ` ${list(a.followers.slice(0, 3))} ${a.followers.length > 1 ? 'reageerden' : 'reageerde'}.`;
      const dr = a.dropped.filter(id => mineR(id) || top3.includes(id));
      if (dr.length) re += ` ${list(dr.slice(0, 3))} ${dr.length > 1 ? 'konden' : 'kon'} niet volgen.`;
      const g = groupOf(i), lead = i === 0 && F[1] ? F[1].gap : 0;
      let out;
      if (p === 'F') out = i === 0 ? (a.m === 'laatste' && lead >= 2 ? ' en hield stand tot de streep' : ' en hield het vol tot de streep') : a.m === 'laatste' ? `, maar werd voor de streep gegrepen (${i + 1}e)` : `, maar werd nog voorbijgereden (${i + 1}e)`;
      else if (i === 0 && lead >= 5) out = ` en reed solo naar de zege, ${fmtS(lead)} voor de rest`;
      else if (i === 0) out = ' en won de rit';
      else if (F[i].gap <= 2 && firstGroup <= 6 && secondGap >= 5) out = ` en kwam aan in een kopgroep van ${firstGroup} (${i + 1}e)`;
      else if (F[i].gap <= 15) out = `, maar werd teruggehaald (${i + 1}e)`;
      else if (g >= 2) out = `, maar kwam niet weg uit zijn groep (${i + 1}e op ${fmtS(F[i].gap)})`;
      else out = `, maar zat er nadien door (${i + 1}e op ${fmtS(F[i].gap)})`;
      told.add(a.id);
      add(`${t}${out}.${re}`, mineR(a.id) || a.followers.some(mineR) || a.dropped.some(mineR), out ? `${t}.${re}` : null);
      if (a.at && log.detail && log.detail.km) out_[out_.length - 1].p = Math.min(0.97, a.at / log.detail.km); // waar op het parcours (voor de live-uitzending)
    });
    // hoe de rit beslist werd, volgens de tijden
    if (p !== 'F') {
      const lead = F[1] ? F[1].gap : 0;
      if (lead >= 5 && !told.has(F[0].id)) add(`${nm(F[0].id)} reed in de finale weg en won solo, ${fmtS(lead)} voor ${nm(F[1].id)}.`, mineR(F[0].id));
      else if (lead < 5 && firstGroup <= 8 && secondGap >= 5) add(`Een kopgroep van ${firstGroup} renners sprintte om de zege, ${fmtS(secondGap)} voor de volgende renners.`, F.slice(0, firstGroup).some(x => mineR(x.id)));
      else if (lead < 5 && firstGroup > 8) add(`De rit werd beslist in een sprint van een groep van ${firstGroup} renners.`, false);
    }
  }
  (log.events || []).filter(e => e.what !== 'val in de afdaling' && e.what !== 'slechte dag').filter(e => mineR(e.id) || log.full.slice(0, 10).some(x => x.id === e.id) || ['kopman', 'shadow'].includes(byId[e.id].plan.role) && e.what !== 'slechte dag').slice(0, 4).forEach(e => add(`Pech voor ${nm(e.id)}: ${e.what}.`, mineR(e.id)));
  const f = log.full;
  add(`${nm(f[0].id)} won de rit${f[1] ? ' voor ' + nm(f[1].id) + (f[2] ? ' en ' + nm(f[2].id) : '') : ''}.`, mineR(f[0].id));
  if (log.leaders && log.leaders.gc !== prevGc) add(`${nm(log.leaders.gc)} neemt de leiding in het klassement.`, mineR(log.leaders.gc));
  (log.out || []).filter(o => mineR(o.id) || ['kopman', 'shadow'].includes(byId[o.id].plan.role)).slice(0, 4).forEach(o => add(`${nm(o.id)} ${({ 'opgave': 'kwam ten val en moest opgeven', 'opgave (uitgeput)': 'gaf uitgeput op', 'buiten tijd': 'kwam buiten de tijd binnen' })[o.why] || 'viel uit (' + o.why + ')'}.`, mineR(o.id)));
  return out;
}
function finishTour(g) {
  if (g.phase === 'done') return;
  const { cfg, teams, state } = g;
  const cl = classifications(state);
  cl.gc.slice(0, 10).forEach((r, i) => addPts(g, r.teamIdx, 'gcFinal', cfg.final.gc[i], 'eind', r.id));
  cl.green.filter(r => r.green > 0).slice(0, 10).forEach((r, i) => addPts(g, r.teamIdx, 'greenFinal', cfg.final.green[i], 'eind', r.id));
  cl.kom.filter(r => r.kom > 0).slice(0, 10).forEach((r, i) => addPts(g, r.teamIdx, 'komFinal', cfg.final.kom[i], 'eind', r.id));
  cl.team.slice(0, 5).forEach((ti, i) => addPts(g, ti, 'team', cfg.final.team[i], 'eind'));
  const sc = teams.flatMap(t => t.riders).sort((a, b) => b.combat - a.combat)[0];
  if (sc && sc.combat) addPts(g, sc.teamIdx, 'superComb', cfg.final.superCombatif, 'eind', sc.id);
  teams.forEach(t => { teamTotal(cfg, t); t.goalsEnd = goalsLabel(t.goals); });
  g.cl = cl; g.superComb = sc && sc.combat ? sc.id : null; g.phase = 'done';
}
function simTour(rawRiders, opts = {}) {
  const g = newGame(rawRiders, opts);
  while (g.phase === 'draft') draftRound(g);
  while (g.phase === 'tour') nextStage(g);
  const d = g.draft, seat = d.order ? Object.fromEntries(d.order.map((t, i) => [t, d.mode === 'stagger' ? ((i - d.start[0] + d.n) % d.n) + 1 : i + 1])) : null; // plaats in de eerste schijf
  return { teams: g.teams, stages: g.stages, cl: g.cl, byId: g.byId, superComb: g.superComb, course: g.course, seat };
}

// ---------- batch: veel rondes ----------
function simBatch(rawRiders, n, opts = {}) {
  const agg = {}; STRATEGIES.forEach(s => agg[s] = { sum: 0, wins: 0, teams: 0, parts: {} });
  const goalAgg = {}, seatAgg = {};
  const prof = {}; let outs = 0, riders = 0, winnerRoles = {}, gcWinStrat = {};
  for (let k = 0; k < n; k++) {
    const res = simTour(rawRiders, { ...opts, seed: (opts.seed || 1) + k * 7919 });
    const best = res.teams.slice().sort((a, b) => b.total - a.total)[0];
    res.teams.forEach(t => { const a = agg[t.strategy]; a.sum += t.total; a.teams++; for (const p in t.points) a.parts[p] = (a.parts[p] || 0) + t.points[p]; });
    agg[best.strategy].wins++;
    if (res.seat) res.teams.forEach(t => { const s = seatAgg[res.seat[t.idx]] ||= { n: 0, wins: 0, sum: 0 }; s.n++; s.sum += t.total; if (t === best) s.wins++; });
    res.teams.forEach(t => { const g = goalAgg[t.goalsStart] ||= { n: 0, sum: 0, wins: 0 }; g.n++; g.sum += t.total; if (t === best) g.wins++; });
    const gs = res.teams[res.cl.gc[0].teamIdx].strategy; gcWinStrat[gs] = (gcWinStrat[gs] || 0) + 1;
    res.stages.forEach(s => {
      if (s.rest) return;
      const pr = prof[s.sub] ||= { n: 0, vlucht: 0, catWins: {} };
      pr.n++; if (s.vluchtWon) pr.vlucht++;
      const w = res.byId[s.top[0].id]; pr.catWins[w.cat] = (pr.catWins[w.cat] || 0) + 1;
      winnerRoles[s.winnerRole] = (winnerRoles[s.winnerRole] || 0) + 1;
    });
    res.teams.forEach(t => t.riders.forEach(r => { riders++; if (r.out === 'buiten tijd') outs++; }));
  }
  return { n, agg, goalAgg, seatAgg, prof, outPct: outs / riders, winnerRoles, gcWinStrat };
}

if (typeof module !== 'undefined') module.exports = { staminaEstimate, expectTeams, startTerrain, breakAbility, aiBlockList, charStrength, climbChar, climbShapes, mountainOf, teamValue, draftWaiting, draftOptions, draftSubmit, setFor, ATK_MODEL, attackPoints, attackOptions, attackChance, legacyAtk, remainingTerrain, AI_TEAMS, draftTurn, buildStory, hillyOf, teamStrength, rosterValue, pointsPlan, startTour, simTour, simBatch, newGame, draftRound, draftAdvance, bandOrder, humanPack, nextStage, upcomingStage, planTeam, teamCore, generateCourse, makeRng, DEFAULT_CONFIG, DEFAULT_COURSE, STRATEGY_NAME, PROFILE_NAME, SUB_NAME, FAM, prepareRiders };

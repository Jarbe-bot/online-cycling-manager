# Maakt riders-v3.json uit:
#   bron.xlsx           CyclingOracle-export (Blad1: ploeg, land, leeftijd; Blad2: alle stats)
#   terug.xlsx          (optioneel) de nagekeken lijst: blad 2 met ploegen voor renners buiten Blad1
#   transfers-*.txt     transfers (rouleur.cc), worden als laatste toegepast
#   pensioen.txt        renners die gestopt zijn
# Keuze: renners met een gekende ploeg, de sterksten op hun beste specialiteit (en een beetje hun gemiddelde).
# Stats: Uithouding = GC, Kracht = kasseien/vlak/eendagskoersen, Tijdrit = ITT (met een bodem: 20 betekent
# "geen uitslagen", niet "kan niet tijdrijden"), Heuvels = HLL, Klimmen = MTN, Sprint = SPR.
import json, os, re, sys, glob, openpyxl
from lees import lees
from namen import toks, zoek
from transfers import lees_transfers

N = int(sys.argv[1]) if len(sys.argv) > 1 else 320  # de draft gebruikt precies 8 schijven van 40 renners
M = float(os.environ.get('STRETCH', '3'))
log = []

R = lees()
# 1. ploegen die jij invulde voor renners buiten Blad1
if os.path.exists('terug.xlsx'):
    ws = openpyxl.load_workbook('terug.xlsx', data_only=True).worksheets[1]
    for row in ws.iter_rows(min_row=2, values_only=True):
        naam, ploeg = (row[1] or '').strip(), (str(row[2] or '')).strip()
        if not naam or ploeg in ('', '?'): continue
        hits = zoek(naam, R)
        if len(hits) != 1: log.append(f'nagekeken lijst: {naam} niet (eenduidig) gevonden'); continue
        if ploeg.lower() == 'retired': hits[0]['stop'] = True; continue
        if hits[0].get('team') != ploeg: hits[0]['team'] = ploeg; hits[0]['bron'] = 'jij'
# 2. transfers (overschrijven alles)
for t in lees_transfers(*sorted(glob.glob('transfers-*.txt'))):
    hits = zoek(t['name'], R)
    if len(hits) == 1: hits[0]['team'] = t['naar']; hits[0]['bron'] = 'transfer'
    elif len(hits) > 1: log.append(f"transfer: {t['name']} komt meer dan eens voor")
# 3. gestopt
for naam in open('pensioen.txt', encoding='utf-8'):
    naam = naam.strip()
    if not naam or naam.startswith('#'): continue
    for r in zoek(naam, R): r['stop'] = True

# ploegnamen gelijk trekken (ploegchemie werkt op de exacte naam)
ALIAS = {'astana': 'XDS Astana Team', 'picnicpostnl': 'Team Picnic PostNL', 'ineosgrenadiers': 'Netcompany INEOS Cycling Team'}
key = lambda t: re.sub(r'[^a-z0-9]', '', t.lower())
canon = {}
for r in R:
    if r.get('team') and r.get('bron') is None: canon.setdefault(key(r['team']), r['team'])  # spelling uit Blad1 heeft voorrang
for r in R:
    if not r.get('team'): continue
    k = key(r['team'])
    if k in ALIAS: r['team'] = ALIAS[k]; k = key(r['team'])
    r['team'] = canon.setdefault(k, r['team'].strip())

def stats(r):
    return dict(GC=r['GC'], CLS=round(.45 * r['COB'] + .4 * r['FLT'] + .15 * r['OR']), TT=r['ITT'], HIL=r['HLL'], CLB=r['MTN'], SPR=r['SPR'])
for r in R:
    r['d'] = stats(r)
    r['sel'] = .7 * max(r['d'].values()) + .3 * r['AVG']
# jouw keuze (keuze.txt): + altijd erbij, - nooit; de rest op sterkte, met een kleine bonus voor ervaring (bekendere renners)
plus, min_ = [], []
if os.path.exists('keuze.txt'):
    for x in open('keuze.txt', encoding='utf-8'):
        x = x.strip()
        if x[:1] in '+-' and len(x) > 1:
            hits = zoek(x[1:].strip(), R)
            if len(hits) != 1: log.append(f'keuze: {x[1:].strip()} niet (eenduidig) gevonden'); continue
            if hits[0].get('stop'): log.append(f'keuze: {hits[0]["name"]} is gestopt'); continue
            if not hits[0].get('team'): log.append(f'keuze: {hits[0]["name"]} heeft geen ploeg'); continue
            (plus if x[0] == '+' else min_).append(hits[0]['name'])
ERV = float(os.environ.get('ERVARING', '0.8'))
for r in R: r['sel2'] = r['sel'] + ERV * min(8, max(0, (r.get('age') or 25) - 23))
kies = sorted([r for r in R if r.get('team') and not r.get('stop') and r['name'] not in min_], key=lambda r: -r['sel2'])
vast = [r for r in kies if r['name'] in plus]
pool = vast + [r for r in kies if r['name'] not in plus][:N - len(vast)]
pool.sort(key=lambda r: -r['sel'])
CATS = ['GC', 'CLS', 'TT', 'HIL', 'CLB', 'SPR']
# waarde waarmee de motor rekent: boven 70 worden verschillen uitvergroot (CyclingOracle stopt bij 100, dus de toppers liggen er dicht op elkaar)
stretch = lambda v: v if v <= 70 else 70 + (v - 70) * M
eng = lambda c, v: round(stretch(25 + .75 * v if c == 'TT' else v))
out = [{'id': i + 1, 'name': r['name'], 'team': r['team'], 'nat': r.get('nat'), 'age': r.get('age'),
        's': [eng(c, r['d'][c]) for c in CATS], 'd': r['d']} for i, r in enumerate(pool)]
json.dump(out, open('riders-v3.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump({'pool': pool, 'kies': kies, 'alle': R, 'log': log}, open('/tmp/bouw.json', 'w'), ensure_ascii=False, default=str)
print(len(out), 'renners (' + str(len(vast)) + ' vast gekozen) | ploegen:', len({r['team'] for r in pool}))
for x in log: print(' !', x)

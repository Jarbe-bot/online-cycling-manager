# leest het CyclingOracle-bestand: Blad1 = ploeg, land, leeftijd; Blad2 = alle stats
import openpyxl
def lees(pad='bron.xlsx'):
    wb = openpyxl.load_workbook(pad, data_only=True)
    info = {r[13]: r for r in wb['Blad1'].iter_rows(min_row=2, values_only=True) if r[0] and r[13]}
    out = []
    for r in wb['Blad2'].iter_rows(min_row=2, values_only=True):
        if not r[0] or not isinstance(r[1], int): continue  # herhaalde kopregels van het kopiëren overslaan
        k = ['AVG','FLT','COB','HLL','MTN','SPR','ITT','GC','OR','TTL','TTS','PR']
        d = dict(zip(k, r[1:13])); d['name'] = r[0].strip(); d['url'] = r[14]
        i = info.get(r[14])
        if i: d.update(team=i[1], nat=i[2], age=int(str(i[5]).split()[0]) if i[5] else None)
        out.append(d)
    return out

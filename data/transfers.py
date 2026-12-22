# leest de transferlijsten (gekopieerd van rouleur.cc): naam, oude ploeg, "to", nieuwe ploeg
import re
def lees_transfers(*paden):
    out = []
    for p in paden:
        L = [re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', x).strip() for x in open(p, encoding='utf-8').read().split('\n')]
        for i, x in enumerate(L):
            if x == 'to' and i >= 3 and i + 1 < len(L) and L[i - 2].startswith('age'):
                out.append({'name': L[i - 3], 'van': L[i - 1], 'naar': L[i + 1]})
    return out

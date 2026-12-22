# namen vergelijken ondanks accenten, volgorde en schrijfwijze (Primoz Roglic = Primož Roglič, Honore = Frølich Honoré)
import unicodedata, re
EXTRA = str.maketrans({'ø': 'o', 'Ø': 'O', 'æ': 'ae', 'đ': 'd', 'ł': 'l', 'ß': 'ss'})
def toks(n):
    n = unicodedata.normalize('NFKD', n.translate(EXTRA)).encode('ascii', 'ignore').decode().lower()
    return frozenset(t for t in re.split(r'[^a-z]+', n) if t)
def zoek(naam, lijst, key=lambda r: r['name']):
    t = toks(naam)
    exact = [r for r in lijst if toks(key(r)) == t]
    if exact: return exact
    return [r for r in lijst if len(t & toks(key(r))) >= 2 and (t <= toks(key(r)) or toks(key(r)) <= t)]

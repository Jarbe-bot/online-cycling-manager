# Bouwt index.html uit src/ui.js (het spel) + src/shell.js (online laag) en kopieert style.css en de engine.
# Gebruik: python3 build.py
import shutil, pathlib, datetime, zoneinfo
STAMP = datetime.datetime.now(zoneinfo.ZoneInfo('Europe/Brussels')).strftime('%d/%m %H:%M')  # versie, zichtbaar onderaan de pagina
V = datetime.datetime.now().strftime('%y%m%d%H%M')  # tegen een oude versie in de cache van de browser
here = pathlib.Path(__file__).parent
sim = here.parent / 'sim'
if (sim / 'engine.js').exists():
    shutil.copy(sim / 'engine.js', here / 'engine.js')   # de engine voor de browser (voorspellingen, assistent)
    shutil.copy(sim / 'riders.json', here / 'riders.json')
UI = ['k_core', 'a_core', 'b_draft', 'k_plan', 'c_plan', 'k_live', 'd_live', 'e_results']  # volgorde telt
ui = '\n'.join((here / 'src' / 'ui' / (n + '.js')).read_text() for n in UI)
shell = (here / 'src' / 'shell.js').read_text()
shutil.copy(here / 'src' / 'style.css', here / 'style.css')
html = f"""<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b0c0e">
<title>Wielermanager</title>
<link rel="preload" href="/fonts/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css?v={V}">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Wielermanager">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
</head>
<body>
<header class="topbar"><a class="logo" href="#/"><span class="logo-mark" aria-hidden="true"></span><b>Wielermanager</b><span class="logo-sub">Grand Tour</span></a><div class="who" id="who"></div></header>
<main id="app"><div class="loading"><span></span></div></main>
<footer class="build">Versie {STAMP}</footer>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"></script>
<script src="/engine.js?v={V}"></script>
<script>
{ui}
{shell}
boot();
</script>
</body>
</html>
"""
(here / 'index.html').write_text(html)
print('index.html', len(html) // 1024, 'KB')

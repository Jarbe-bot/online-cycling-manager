# Bouwt index.html voor de online versie uit de speelbare versie (../sim/play_shell.html) + de online laag.
# Gebruik: python3 build.py   (kopieert ook de laatste engine.js en riders.json)
import re, shutil, pathlib
here = pathlib.Path(__file__).parent
sim = here.parent / 'sim'
shutil.copy(sim / 'engine.js', here / 'engine.js')
shutil.copy(sim / 'riders.json', here / 'riders.json')
src = (sim / 'play_shell.html').read_text()
main = src[src.index("const $ = id =>"):src.rindex('</script>')]

def rep(a, b, cnt=1):
    global main
    assert main.count(a) == cnt, (a[:80], main.count(a))
    main = main.replace(a, b)

# lokaal spel starten bestaat niet meer
main = re.sub(r"\$\('seed'\)\.value = [^\n]*\n", '', main)
main = re.sub(r"\$\('btnNew'\)\.onclick = [^\n]*\n", '', main)
main = re.sub(r"  if \(!G\) \{ \$\('app'\)\.innerHTML = [^\n]*\n", "  if (!G) return;\n", main)
# draft: de server beslist wie aan de beurt is
rep("  if (G.draft.mode === 'band') draftAdvance(G);\n  if (G.phase !== 'draft') return render();\n", "")
rep("Jij kiest als <b>${d.turn + 1}e van ${d.n}</b>", "Jij kiest als <b>${bandOrder(d).indexOf(G.human) + 1}e van ${d.n}</b>")
rep("  let h = courseHtml(G.course, false);\n  const sorted = pack", "  let h = draftTurnHtml() + courseHtml(G.course, false);\n  const sorted = pack")
rep("  document.querySelectorAll('[data-pick]').forEach(el => el.onclick = () => { G.draft.mode === 'band' ? draftAdvance(G, +el.dataset.pick) : draftRound(G, +el.dataset.pick); if (G.phase === 'tour') { LASTLOG = null; PLAN = null; } render(); window.scrollTo(0, 0); });",
    "  const myTurn = ONLINE.state.game.turn === G.human;\n  document.querySelectorAll('[data-pick]').forEach(el => { if (!myTurn) { el.classList.add('locked'); return; } el.onclick = async () => { if (!confirm('Kies ' + RIDER_NAME(+el.dataset.pick) + '?')) return; try { await api('pick', { id: ONLINE.compId, riderId: +el.dataset.pick }); openComp(ONLINE.compId); } catch (e) { alert(e.message); openComp(ONLINE.compId); } }; });\n  tickClock();")
# rit: statusbalk met deadline, spelers en indienen in plaats van zelf rijden
rep("""<span style="flex:1"></span><span class="mut">Etappe ${up.no}: ${SUB_NAME[s.type]}</span><button id="btnRide">Rij etappe ${up.no}</button></div>` + body;""", """</div>` + body;""")
rep("  $('app').innerHTML = `<div class=\"tabs\">", "  $('app').innerHTML = statusBarHtml(up) + `<div class=\"tabs\">")
rep("  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { TAB = b.dataset.tab; renderStagePlan(); window.scrollTo(0, 0); });",
    "  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { TAB = b.dataset.tab; renderStagePlan(); window.scrollTo(0, 0); });\n  { const tb = document.querySelector('.tabs'), on = document.querySelector('.tab.on'); if (tb && on) tb.scrollLeft = on.offsetLeft - (tb.clientWidth - on.offsetWidth) / 2; } // actieve tab in beeld op gsm")
i = main.index("  $('btnRide').onclick = () => {")
j = main.index("  };\n", i) + 4
main = main[:i] + "  $('btnSave').onclick = () => submitPlan(false);\n  $('btnReady').onclick = () => submitPlan(true);\n  tickClock();\n" + main[j:]
# managersklassement: spelers herkenbaar, overal ploegkleuren naast de naam
main = main.replace("<td>${i + 1}</td><td>${t.player ? '👤 ' : ''}${esc(t.name)}</td>", "<td>${i + 1}</td><td>${teamTag(t.idx)}${t.player ? ' 👤' : ''}</td>")
main = main.replace("<td>${i + 1}</td><td>${t.name}</td>", "<td>${i + 1}</td><td>${teamTag(t.idx)}${t.player ? ' 👤' : ''}</td>")
main = main.replace("+ G.teams[ti].name +", "+ teamTag(ti) +")
main = main.replace("""let h = '<div class="grid"><div class="card"><h2>Managers</h2>""", """let h = '<div class="grid wide"><div class="card"><h2>Managers</h2>""")
# de doelstelling van de AI-ploegen blijft verborgen in het echte spel
main = main.replace("""<td>${teamTag(t.idx)}${t.player ? ' 👤' : ''}</td><td class="mut">${t.human ? '' : t.goalsStart.replace(' + etappes', '')}</td>""", """<td>${teamTag(t.idx)}${t.player ? ' 👤' : ''}</td>""")
main = main.replace('<tr><th></th><th>Ploeg</th><th></th><th class="n">Ptn</th>', '<tr><th></th><th>Ploeg</th><th class="n">Ptn</th>')
for a in ['G.teams[i].name', 'G.teams[o.teamIdx].name', 'G.teams[r.teamIdx].name', 'G.teams[ti].name']:
    main = main.replace('${' + a + '}', '${teamTag(' + a[8:a.index(']')] + ')}')

draft_turn = r"""
// wie is er aan de beurt in de draft, en hoe lang nog
function draftTurnHtml() {
  const s = ONLINE.state, turn = s.game.turn, p = s.players.find(x => x.team === turn);
  const mine = turn === G.human;
  const who = mine ? '<b style="color:var(--acc)">Jij bent aan de beurt!</b>' : p ? `<b>${esc(p.name)}</b> is aan de beurt` : 'Een AI-ploeg kiest';
  const last = (G.draft.log || []).slice().reverse().find(x => s.players.some(q => q.team === x.team));
  const lastTxt = last ? `<div class="mut">Laatste pick van een speler: ${esc(s.players.find(q => q.team === last.team).name)} koos ${esc(RIDER_NAME(last.id))}</div>` : '';
  return `<div class="statusbar"><div style="flex:1;min-width:200px"><div class="stage">Draft · ronde ${G.draft.round + 1} van ${G.draft.per}</div><div>${who}</div>${lastTxt}<div class="mut">Wie niet op tijd kiest, laat zijn assistent kiezen.</div></div>${s.comp.deadline ? `<span class="mut">Tijd</span><span class="cd">${fmtLeft(new Date(s.comp.deadline) - Date.now())}</span>` : ''}</div>`;
}
"""
css = (here / 'src' / 'style.css').read_text()
# inline stijlen omzetten naar klassen uit style.css, zodat alle opmaak op één plek staat
STYLE_CLASS = {
 'margin-top:6px':'mt6','margin-bottom:6px':'mb6','margin-bottom:8px':'mb8','flex:1':'grow','justify-content:space-between':'between','width:100%':'w100','margin:0':'m0',
 'margin:4px 0':'my4','padding:0 6px':'px6','color:var(--acc)':'c-acc','color:var(--grn)':'c-grn','margin:6px 0':'my6','margin-top:8px':'mt8','margin-bottom:10px':'mb10',
 'border-color:var(--grn)':'bd-grn','font-size:12px;color:var(--grn);margin-top:2px':'chem-note','border-color:var(--acc)':'bd-acc',
 'padding:8px 10px;border:1px solid var(--line);border-radius:8px;margin-bottom:8px':'box','margin:4px 0 8px':'note','margin-top:10px':'mt10','flex:1;min-width:200px':'grow minw200',
 'margin-top:12px':'mt12','float:right':'fr','font-size:12px;margin-top:4px':'small mt4','padding:2px 8px':'btn-sm','width:56px':'w56','max-height:420px':'mh420','font-size:13px':'fs13',
 'margin-top:6px;font-size:13px':'mt6 fs13','margin-top:2px':'mt2','margin:2px 0 0 18px':'knecht-list','margin-left:18px':'ml18',
 'padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:#162033;margin-bottom:8px':'box box-gel','opacity:.5;cursor:default':'rider-out',
 'color:var(--red);font-size:12px':'warn','cursor:default':'nocursor','margin-top:4px':'mt4','padding:8px 10px;border-radius:8px;background:#3f3a12;margin-bottom:8px':'box-me',
 'margin:0 0 8px':'mb8','margin:-4px 0 8px':'note-tight','cursor:pointer':'pointer','padding:4px 10px;font-size:13px':'btn-xs','max-width:460px':'narrow',
 'margin-top:8px;color:var(--grn)':'mt8 c-grn','font-family:var(--cond);font-size:18px':'cond18',
 'width:110px;text-transform:uppercase;font-family:var(--cond);font-size:18px;letter-spacing:2px':'code-input','padding:4px 0':'py4'}
TAG = re.compile(r'<([a-zA-Z][a-zA-Z0-9]*)((?:[^<>"]|"[^"]*")*?)\s(style|class)="([^"]*)"((?:[^<>"]|"[^"]*")*)>')
def to_classes(code):
    left = []
    def fix(m):
        tag, attrs = m.group(1), m.group(0)
        sm = re.search(r'\sstyle="([^"$]*)"', attrs)
        if not sm: return attrs
        st = sm.group(1)
        if st not in STYLE_CLASS: left.append(st); return attrs
        cls = STYLE_CLASS[st]
        attrs = attrs.replace(sm.group(0), '', 1)
        cm = re.search(r'\sclass="([^"]*)"', attrs)
        if cm: attrs = attrs.replace(cm.group(0), f' class="{cm.group(1)} {cls}"', 1)
        else: attrs = f'<{tag} class="{cls}"' + attrs[len(tag) + 1:]
        return attrs
    for _ in range(3): code = TAG.sub(fix, code)
    return code, left
shell = (here / 'src' / 'shell.js').read_text()
main, left1 = to_classes(main)
draft_turn, left2 = to_classes(draft_turn)
shell, left3 = to_classes(shell)
main = main.replace('<button class="sec" style="padding:0 6px" data-down', '<button class="sec px6" data-down')  # tag met een < in een voorwaarde
(here / 'style.css').write_text(css)
print('inline stijlen over (dynamisch of eenmalig):', sorted(set(left1 + left2 + left3)))
html = f"""<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#070b18">
<title>Wielermanager</title>
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header><a class="logo" href="#/"><b>Wielermanager</b><span class="tag">Grand Tour</span></a><div class="who" id="who"></div></header>
<main id="app"><div class="card">Laden…</div></main>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"></script>
<script src="/engine.js"></script>
<script>
{main}
{draft_turn}
{shell}
boot();
</script>
</body>
</html>
"""
(here / 'index.html').write_text(html)
print('index.html', len(html) // 1024, 'KB')

# Wielermanager online

Draft je ploeg, stippel per rit je tactiek uit en rij een grote ronde van 21 etappes tegen je vrienden en AI-ploegen.

## Hoe het werkt

- **Inloggen** met e-mailadres en wachtwoord. Jij maakt de accounts aan in Supabase. Een inloglink per mail kan ook, maar Supabase verstuurt er gratis maar een paar per uur.
- **Ploegen**: elke speler kiest een ploegnaam en twee kleuren (aan te passen in de lobby). De AI-ploegen hebben verzonnen namen en vaste kleuren; lijkt een AI-kleur te hard op die van een speler, dan krijgt die AI-ploeg een andere kleur.
- **Competitie**: de maker kiest het speeltempo (elke dag om een vast uur, om de zoveel minuten, of zodra iedereen klaar is) en de tijd per pick. Vrienden doen mee met de code of de uitnodigingslink. Lege plaatsen tot 20 ploegen worden AI-ploegen.
- **Draft**: wie aan de beurt is, krijgt een klok. Wie niet op tijd kiest, laat zijn assistent kiezen.
- **Ritten**: plannen blijven verborgen tot de rit gereden is. De rit start zodra iedereen klaar is of de deadline voorbij is. Bij **vaste uren** vertrekt de rit altijd op het vaste uur, ook als iedereen al klaar is; met het vinkje **Meteen rijden als iedereen klaar is** vertrekt hij vroeger. De maker kan het speeltempo ook tijdens het spel wijzigen (tab Klassementen); de deadline van de openstaande rit blijft staan. Wie niets indient, laat zijn assistent-ploegleider rijden.
- **De server is de enige waarheid**: hij bewaart alleen de seed, de picks en de plannen, en speelt het spel daaruit opnieuw af. Ritten en verlopen picks worden afgehandeld zodra iemand het spel opent, en ook één keer per dag door een geplande taak.

## Installeren (eenmalig)

### 1. Supabase (database en inloggen)

1. Maak een gratis project op [supabase.com](https://supabase.com).
2. Ga naar **SQL Editor**, plak de inhoud van `supabase/schema.sql` en klik **Run**.
3. Ga naar **Project Settings → API** en noteer:
   - **Project URL**
   - **anon public** key
   - **service_role** key (geheim, nooit in de browser gebruiken)

### 2. Vercel (website en server)

1. Zet deze map in een GitHub-repository en importeer die in Vercel (**Add New → Project**). Een framework kiezen is niet nodig.
2. Voeg bij **Settings → Environment Variables** toe:
   - `SUPABASE_URL` = de Project URL
   - `SUPABASE_ANON_KEY` = de anon public key
   - `SUPABASE_SERVICE_ROLE_KEY` = de service_role key
   - `CRON_SECRET` = een lange willekeurige tekst
3. Klik **Deploy** en noteer je adres, bijvoorbeeld `https://wielermanager.vercel.app`.

### 3. Accounts voor je vrienden

In Supabase, **Authentication → Users → Add user → Create new user**:
- vul het e-mailadres en een wachtwoord in;
- vink **Auto Confirm User** aan;
- stuur je vriend zijn e-mailadres, wachtwoord en het adres van het spel.

Maak er ook een voor jezelf. Zet bij **Authentication → Sign In / Providers → Email** de optie **Allow new users to sign up** uit, dan kan niemand anders een account maken.

### 4. Inloglinks laten werken (optioneel)

In Supabase, **Authentication → URL Configuration**:
- **Site URL**: je Vercel-adres
- **Redirect URLs**: je Vercel-adres met `/**` erachter

Supabase verstuurt standaard maar een paar inlogmails per uur. Voor een grotere groep stel je bij **Authentication → SMTP Settings** een eigen mailserver in (bijvoorbeeld Resend of Brevo, gratis voor kleine aantallen).

## Lokaal testen (zonder Supabase)

```bash
npm install
npm test          # volledige competitie met 3 spelers via de API
npm run dev       # http://localhost:3000, inloggen met een testnaam
```

Zonder Supabase-gegevens gebruikt de server een tijdelijke geheugen-database.

## Pushmeldingen en de klok

Spelers krijgen een melding als ze aan de beurt zijn in de draft, als een rit gereden is (met hun eigen resultaat), een uur voor de deadline als ze nog niet ingediend hebben, en als iedereen op hen wacht.

1. Voer in Supabase > SQL Editor de nieuwe onderdelen van `supabase/schema.sql` uit (alles is `if not exists`, dus het hele bestand opnieuw uitvoeren mag).
2. Open `supabase/klok.sql`, vul je site-adres en je `CRON_SECRET` in, en voer het uit. Vanaf dan roept Supabase elke 5 minuten de server aan: ritten vertrekken op tijd en meldingen gaan meteen weg.
3. In de app: tik op het belletje bovenaan (of op "Meldingen aanzetten"). Op Android en de computer werkt dat meteen. Op iPhone moet je de site eerst via Deel > Zet op beginscherm installeren en van daaruit openen.

De sleutels om meldingen te ondertekenen maakt de server zelf aan en bewaart hij in de tabel `app_kv`; je hoeft niets in te stellen. Wil je ze toch zelf kiezen, zet dan `VAPID_PUBLIC_KEY` en `VAPID_PRIVATE_KEY` in Vercel.

## Het uitzicht aanpassen

Alle opmaak staat in `src/style.css` (bij het bouwen gekopieerd naar `style.css`). Bovenaan staan de kleuren als variabelen: `--acc` is het geel van de leiderstrui, `--bg` de achtergrond, `--s1` tot `--s3` de vlakken, `--line` de haarlijnen. Het lettertype is Archivo; het staat zelf in `fonts/`, zodat er niets van Google geladen wordt.

## Versies van de spelmotor

Elke competitie onthoudt met welke versie van de spelmotor ze gemaakt werd (`engines/v1.js`, `engines/v2.js` …). Omdat de server het spel telkens opnieuw afspeelt uit de picks en plannen, zou een nieuwe motor anders de hele lopende ronde herschrijven. Een nieuwe motorversie geldt dus alleen voor nieuwe competities.

- **v1**: de eerste online versie.
- **v2**: wordt een vlucht voor het klassement achtervolgd en haalt ze het toch, dan krijgt de best geplaatste vluchter zelden veel meer dan zijn achterstand op geel. AI-renners met minder dan 24 stamina sparen zich in de groupetto, zodat er in week drie geen hele ploegen meer opgeven.

- **v3** (nieuwe competities): renners en cijfers van CyclingOracle (`riders-v3.json`, schaal 20-100). Herstel na elke rit volgens de rang in uithouding.

- **v4**: zoals v3, maar de steun van knechten rekent met de gewone cijfers. In v3 gaven klassementsmannen te vaak op omdat hun knechten te zwak meetelden.
- **v5** (nieuwe competities): je kiest waar op het parcours je kopman aanvalt: op een klim, in de afdaling erna, van ver op een vlakke rit, op de slotklim (aankomst bergop) of in de laatste kilometers. De kans hangt af van wat er nog komt na het aanvalspunt, of hij de klimmen ervoor overleeft, welke ploegen belang hebben om te jagen en hoe ver hij in het klassement staat. De assistent geeft per punt een inschatting. Lopende competities op v1–v4 houden de oude vaste momenten.
- **v6** (nieuwe competities): draft met sets. Elke ploeg krijgt een set van 8 renners (3 toppers, 3 middenmoters, 2 knechten), iedereen kiest tegelijk één renner, daarna krijgt de zwakste ploeg de sterkste overgebleven set. De sets worden samengesteld op spelwaarde: de gemiddelde managerpunten per renner, gemeten met `node data/waarde.js` (schrijft `riders-v6.json`). Die waarde staat niet op de kaarten. Picks van één ronde krijgen volgnummer ronde×100 + ploeg, zodat de databank niet hoeft te veranderen.
- **v7** (nieuwe competities): zoals v6, maar een ploeg krijgt nooit een set die ze al eens voor zich had. In v6 gebeurde dat in ongeveer een kwart van de rondes.
- **v8** (nieuwe competities): een sprinter zonder of met een kleine trein zoekt in een massasprint het wiel van de sterkste trein (lukt in ongeveer de helft van de gevallen, vooral bij renners met kracht en heuvels) en krijgt dan 80% van die steun. De vlucht mag groter worden op zware ritten (vlak 5, kasseien 7, heuvels 9–10, bergen 12–14).
- **v9** (nieuwe competities): vluchten zoals in echte grote rondes: op vlakke ritten zo'n 4 man die het zelden halen (3%), in de bergen groepen van 20 die het in bijna de helft van de ritten halen. Wie de vlucht mist, valt terug op wat je kiest: eerste knecht, knecht achteraan, vrijbuiter of kopman.
- **v10** (nieuwe competities): de verwachtingsfactor rekent met de gemeten punten per renner (riders-v10.json, `node data/waarde.js 400 engines/v10.js riders-v10.json`). Een lead-out of tweede sprinter haalt zelf weinig punten en telt dus weinig mee; de oude maatstaf zei niets over de echte punten (samenhang 0,02, nu 0,22). Pure sprinters zonder heuvelbenen gaan niet meer in heuvelvluchten; sprinters met heuvelbenen nog af en toe voor het groen.
- **v11** (nieuwe competities): een renner met een gelletje heeft 10 procentpunt meer kans om mee te springen in de vlucht (naast de +4% voor de rit).
- **v12** (nieuwe competities): de schaduwkopman helpt zijn kopman in de finale (als 60% van een knecht, kost hem 2%) en neemt over als de kopman in de tweede waaier zit of pech heeft; knechten kunnen een beschermde kopman bewaken (per knecht, tot 3: 15% minder kans op de tweede waaier, 10% minder op een val, 15% minder tijdverlies); een knecht met een gelletje geeft 60% meer steun.
- **v13** (nieuwe competities): de verwachtingsfactor geldt alleen nog voor uitschieters: een ploeg meer dan 1,5 standaardafwijking boven het gemiddelde krijgt 12% minder per standaardafwijking daarboven (hoogstens 20%); alle andere ploegen ×1,00, niemand krijgt een bonus. Gemeten: de ploeg met Pogačar wint 6% van de spellen (zonder factor 24%, met de oude factor 8%).

## De rennerslijst bijwerken

Exporteer CyclingOracle naar `data/bron.xlsx` (Blad1: naam, ploeg, land, leeftijd; Blad2: alle stats) en voer `cd data && STRETCH=3 python3 bouw_renners.py` uit. Dat maakt `riders-v3.json` met de 320 sterkste renners van de ploegen in Blad1. Let op: een nieuwe lijst verandert de koers, dus maak er een nieuwe motorversie van (bv. `riders-v4.json` en `engines/v4.js`), anders herschrijf je lopende rondes.

## Bouwen

`python3 build.py` maakt `index.html` uit `src/ui/*.js` (het spel) en `src/shell.js` (inloggen, competities, synchroniseren), kopieert `src/style.css` en haalt de nieuwste `engine.js` en `riders.json` uit `../sim` als die map er is. Tests: `node test/local.js` (server), `node test/push.js` (meldingen), en met `PORT=3123 node test/dev-server.js` in een tweede venster `node test/browser.js`, `node test/visual.js` en `node test/mobile.js`.

## Bestanden

| Bestand | Wat |
|---|---|
| `index.html` | de app (login, competities, lobby, draft, ronde) |
| `style.css` | alle opmaak (gebouwd uit `src/style.css`) |
| `fonts/` | het lettertype Archivo (vrije licentie, `OFL.txt`) |
| `src/ui/` | de schermen: draft, plan, live, uitslagen |
| `src/shell.js` | inloggen, competities, lobby, indienen en automatisch bewaren |
| `engines/` | de spelmotor per versie (de server) |
| `engine.js` | de spelmotor, gedeeld door server en browser |
| `api/game.js` | alle acties: aanmaken, meedoen, starten, kiezen, plan indienen, stand |
| `api/cron.js` | dagelijkse opruimronde |
| `lib/game.js` | opnieuw afspelen, deadlines, wat de speler te zien krijgt |
| `lib/store.js` | Supabase en de test-database |
| `supabase/schema.sql` | de tabellen |

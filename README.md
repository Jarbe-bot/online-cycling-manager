# Wielermanager online

Draft je ploeg, stippel per rit je tactiek uit en rij een grote ronde van 21 etappes tegen je vrienden en AI-ploegen.

## Hoe het werkt

- **Inloggen** met e-mailadres en wachtwoord. Jij maakt de accounts aan in Supabase. Een inloglink per mail kan ook, maar Supabase verstuurt er gratis maar een paar per uur.
- **Ploegen**: elke speler kiest een ploegnaam en twee kleuren (aan te passen in de lobby). De AI-ploegen hebben verzonnen namen en vaste kleuren; lijkt een AI-kleur te hard op die van een speler, dan krijgt die AI-ploeg een andere kleur.
- **Competitie**: de maker kiest het speeltempo (elke dag om een vast uur, om de zoveel minuten, of zodra iedereen klaar is) en de tijd per pick. Vrienden doen mee met de code of de uitnodigingslink. Lege plaatsen tot 20 ploegen worden AI-ploegen.
- **Draft**: wie aan de beurt is, krijgt een klok. Wie niet op tijd kiest, laat zijn assistent kiezen.
- **Ritten**: plannen blijven verborgen tot de rit gereden is. De rit start zodra iedereen klaar is of de deadline voorbij is. Wie niets indient, laat zijn assistent-ploegleider rijden.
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

## Het uitzicht aanpassen

Alle opmaak staat in `style.css`. Bovenaan staan de hoofdkleuren als variabelen (`--acc` is het geel, `--bg` de achtergrond, `--card` de kaarten). Daaronder de knoppen, tabs en tabellen, en onderaan de kleine hulpklassen (`mt6` = marge boven 6 pixels, `box` = kader, `box-me` = jouw-dag-vak, enzovoort) en de aanpassingen voor gsm. Pas het bestand aan en herlaad de pagina; er is geen bouwstap nodig.

## Versies van de spelmotor

Elke competitie onthoudt met welke versie van de spelmotor ze gemaakt werd (`engines/v1.js`, later `v2.js` …). Omdat de server het spel telkens opnieuw afspeelt uit de picks en plannen, zou een nieuwe motor anders de hele lopende ronde herschrijven. Een nieuwe motorversie geldt dus alleen voor nieuwe competities.

## De spelmotor bijwerken

`engine.js`, `riders.json`, `index.html` en `style.css` worden gebouwd uit de speelbare versie in `../sim` met `python3 build.py`. Pas je zelf `style.css` aan, kopieer je wijzigingen dan ook naar `src/style.css`, anders overschrijft een nieuwe bouw ze.

## Bestanden

| Bestand | Wat |
|---|---|
| `index.html` | de app (login, competities, lobby, draft, ronde) |
| `style.css` | alle opmaak |
| `engine.js` | de spelmotor, gedeeld door server en browser |
| `api/game.js` | alle acties: aanmaken, meedoen, starten, kiezen, plan indienen, stand |
| `api/cron.js` | dagelijkse opruimronde |
| `lib/game.js` | opnieuw afspelen, deadlines, wat de speler te zien krijgt |
| `lib/store.js` | Supabase en de test-database |
| `supabase/schema.sql` | de tabellen |

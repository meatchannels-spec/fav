# fuckass videos — de app

Alles staat in deze map. Openen in VS Code, aanpassen, opnieuw uploaden.

| Bestand | Wat erin staat |
|---|---|
| `index.html` | De schermen (start, Bank, Home, Plan, Stats, Doel) |
| `bank.js` | De Bank-tab: saldo, wat binnenkomt en wat eruit gaat, categorieën, spaarpot Zweden, ING-koppeling |
| `tools/bank-sync.mjs` + `.github/workflows/bank.yml` | Haalt je ING-transacties automatisch op (versleuteld) |
| `style.css` | Kleuren en opmaak (kleuren bovenaan) |
| `app.js` | Alle logica: doelen, streaks, XP, confetti, geluid |
| `goals.js` | **Je codes, de mijlpalen naar €200k, het plan (sprints, dagtypes, productielijn) en de dagdoelen**. Hier pas je het traject aan. |
| `config.js` | Je instellingen (doelbedrag, handle) |
| `img/start.jpg` | De foto op het beginscherm |

## Hoe het werkt

- **Home**: je dagdoelen. Roze **MOET** = verplicht, anders streak 0 en de volgende dag komt hij terug als INHAAL. "bonus" = extra XP. Eronder de weg naar Zweden: van 0 via 1.000 abonnees + 4.000 kijkuren (monetized) tot €200.000.
- **Plan**: in welke sprint en week je zit, je weekdoel (lange video's online), de productielijn van je video (7 stappen, elke dag één stap als MOET, op een bouwdag twee), en je weekritme. Stel per dag in of het een school+werk-dag (30 min), schooldag, werkdag of bouwdag is. Geen Shorts: alleen lange video's.
- **Stats**: werkt nu handmatig (Koppelen & instellingen > handmatig). Geld dat binnenkomt voer je hier in, dat schuift je over de weg.
- **Doel**: foto van je huisje, waar het geld heen gaat, jouw codes (aanpassen in `goals.js` bovenaan), en je dagboek.

## A. Je eigen foto

Vervang `img/start.jpg` door jouw foto (zelfde naam). Staand formaat werkt het best.

## B. Op je telefoon zetten (gratis, ±10 min)

Een PWA moet via https online staan. Het makkelijkst is GitHub Pages:

1. Maak een account op github.com en een nieuwe repository, bijvoorbeeld `fav`.
2. Upload alle bestanden uit deze map (ook de mappen `img`, `icons`, `tools` en `.github`). In VS Code kan dit ook via Source Control > Publish to GitHub.
3. Ga in de repo naar **Settings > Pages**, kies *Deploy from a branch*, branch `main`, map `/ (root)`, Save.
4. Na een minuut staat je app op `https://JOUWNAAM.github.io/fav/`.
5. Open die link op je telefoon:
   - **iPhone**: in Safari, deel-knop > *Zet op beginscherm*.
   - **Android**: in Chrome, menu ⋮ > *App installeren* / *Toevoegen aan startscherm*.

Je data (doelen, dagboek, geld) staat **alleen op je telefoon**. De link zelf is openbaar maar niemand kent hem, en niemand ziet jouw data. Maak af en toe een backup via Stats > Koppelen & instellingen > Backup downloaden.

Iets aangepast in VS Code? Upload opnieuw naar GitHub, en open de app (eventueel twee keer) om de nieuwe versie te krijgen.

## C. Meldingen die je achter de broek aan zitten

Een website kan op iPhone zelf geen geplande meldingen sturen. Daarom gebruiken we **ntfy** (gratis, iPhone en Android) plus een klokje op GitHub dat elk uur checkt of je klaar bent.

1. Installeer de app **ntfy** uit de App Store / Play Store.
2. In de fuckass-app: **Plan > Meldingen > Maak er een > Opslaan**. Kopieer dat topic.
3. In de ntfy-app: **+** > plak het topic > Subscribe. Tik in de fuckass-app op **Test**: je telefoon moet piepen.
4. Op GitHub in je repo: **Settings > Secrets and variables > Actions > New repository secret**
   - `NTFY_TOPIC` = hetzelfde topic
   - `APP_URL` = de link van stap B (dan opent een tik op de melding je app)
5. Tab **Actions** > zet workflows aan als GitHub dat vraagt. Klaar.

Wat je dan krijgt (zolang je MOET-doelen nog open staan): 07:00 de dag begint, 16:00 na school, 19:00 tijd om te bouwen, 21:00 streak in gevaar, 22:00 laatste kans. Zodra je alle MOET-doelen afvinkt, meldt de app dat en stoppen de meldingen voor die dag. Tijden en teksten pas je aan in `tools/meldingen.js`. GitHub kan een paar minuten te laat zijn.

Trillen werkt alleen op Android. Geluid werkt overal (zet je telefoon niet op stil).

## D. Later: live YouTube stats koppelen

Niet nodig voor de basis. Als je het wilt:

- **Simpel (abonnees, views, je laatste uploads)**: maak in console.cloud.google.com een project, zet *YouTube Data API v3* aan, maak een **API key** en plak die in de app bij Stats > Koppelen. Dan worden je dagdoelen ook deels op je echte video's gebaseerd (bv. "beantwoord de 14 comments onder je laatste video").
- **Volledig (kijkuren, inkomsten)**: in hetzelfde project ook *YouTube Analytics API* aan, OAuth-toestemmingsscherm instellen (type External, jezelf als testgebruiker), en een **OAuth Client ID** van type *Web application* met als *Authorized redirect URI* exact je app-link, bv. `https://JOUWNAAM.github.io/fav/`. Plak het Client ID in de app en tik *Inloggen met Google*. De login verloopt na een uur; tik dan opnieuw.

Zet keys niet in `config.js` als je repo openbaar is. Vul ze in de app in.

## E. ING automatisch koppelen (eenmalig, ±10 min)

Je ING-transacties komen dan vanzelf in de Bank-tab (4x per dag, of als je op *Nu ophalen* tikt). Dit loopt via **Enable Banking**, een officiële (PSD2) koppeling die gratis is voor je eigen rekeningen. De app kan alleen kijken, nooit geld overmaken.

1. **Enable Banking**: maak een account op enablebanking.com > *Control Panel* > *Applications* > *Register new application*.
   - Environment: **Production**. Naam: bv. `fav`.
   - Redirect URL: `https://meatchannels-spec.github.io/fav/` (precies zo, met / aan het eind).
   - Laat de browser de sleutel maken: er wordt een **.pem**-bestand gedownload. Noteer het **Application ID**.
   - Klik *Activate by linking accounts*, kies **ING (Nederland)** en log in. Zo is de app gratis (alleen jouw eigen rekeningen).
2. **In de app**: Bank > *ING automatisch* > *Sleutels* > **Maak sleutel** > **Kopieer**.
3. **GitHub**: repo `fav` > *Settings* > *Secrets and variables* > *Actions* > *New repository secret*:
   - `EB_APP_ID` = het Application ID
   - `EB_PRIVATE_KEY` = de hele inhoud van het .pem-bestand (open het met Kladblok/TextEdit)
   - `BANK_KEY` = de sleutel die je in stap 2 kopieerde
4. **GitHub token** (zodat de app de koppeling kan starten en je data kan lezen): github.com > je foto > *Settings* > *Developer settings* > *Personal access tokens* > *Fine-grained tokens* > *Generate new token*.
   - Repository access: *Only select repositories* > **`fav` en `fav-data`**.
   - Permissions: **Actions: Read and write** en **Contents: Read and write**. Vervaldatum: zo lang als je wilt.
   - Plak de token in de app bij *GitHub token* en tik **Opslaan**.
   - Zet dezelfde token ook in GitHub als vierde secret in `fav`: `DATA_TOKEN`.
5. Tik op **Koppel ING**, log in bij ING en geef toestemming. Je komt terug in de app en na ±1 minuut staan je transacties erin.

De koppeling is maximaal 180 dagen geldig (regel van de bank). Daarna zegt de app het en tik je opnieuw op *Koppel ING*.

**Privé?** Ja. Je bankdata komt alleen in je **privé** repo `fav-data` (niet in de openbare `fav`), en ook daar alleen versleuteld (AES-256) met jouw bank-sleutel. Die sleutel staat alleen op je telefoon en in de GitHub secrets. In de openbare repo staat alleen code. De GitHub-log toont nooit bedragen of namen. Verlies je de sleutel, maak dan een nieuwe, zet hem in GitHub en koppel opnieuw.

**Geen zin in de koppeling?** Download in Mijn ING je af- en bijschrijvingen als CSV en kies dat bestand in de Bank-tab onder *ING CSV importeren*.

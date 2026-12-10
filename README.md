# Recepkes

<img src="public/icon.svg" width="96" alt="">

Een web-app voor je telefoon om recepten te verzamelen en samen met je huishouden te gebruiken.
Werkt als "app" op je beginscherm (PWA) en wordt gratis gehost op GitHub Pages, met
[Supabase](https://supabase.com) als online database.

## Functies

- **Recept van foto**: foto van een boek of kaartje wordt op de telefoon gelezen (gratis tekstherkenning) en ingevuld in het formulier
- **Recepten** handmatig toevoegen: titel, personen, tijd, labels, ingrediënten, stappen, bron (boek, website) en foto-link
- **Vaste ingrediëntenlijst** met categorieën (afdeling in de winkel); nieuwe ingrediënten worden automatisch toegevoegd bij het opslaan van een recept
- **Zoeken** op naam, label of ingrediënt, bv. `kip paprika` toont recepten met kip én paprika
- **Porties omrekenen** met + en −; hoeveelheden worden netjes getoond (1½, ¼ …)
- **Boodschappenlijst**: recept (of hele week) in één tik erop, gesorteerd op afdeling, dubbele ingrediënten samengevoegd, live gedeeld met je huisgenoten
- **Weekmenu**: recepten per dag inplannen
- **Huishouden**: samen dezelfde recepten, lijst en menu, uitnodigen via code
- **Recepten delen** via een link; de ontvanger kan het lezen zonder account, of het met één tik in de eigen verzameling bewaren

## Eenmalig instellen

### 1. Supabase (database en inloggen)

1. Maak een gratis account en een nieuw project aan op [supabase.com](https://supabase.com).
2. De database wordt automatisch ingericht door GitHub Actions, zie **Database en Edge Functions automatisch bijwerken** hieronder.
3. Ga naar **Project Settings → API** en noteer de **Project URL** en de **publishable key**.
4. Optioneel: zet onder **Authentication → Sign In / Providers → Email** de optie *Confirm email* uit,
   dan hoef je na het aanmelden niet eerst je e-mail te bevestigen.
   Laat je hem aan, zet dan onder **Authentication → URL Configuration** de *Site URL* op je app-adres
   (zie stap 2).

### 2. GitHub Pages (hosting)

1. Zet de Project URL en de **publishable key** in `.env.production` (de *secret key* nooit!).
2. Repo → **Settings → Pages** → bij *Source* kies **GitHub Actions**.
3. Ga naar **Actions** → *Publiceren (database, functions en app)* → **Run workflow** (daarna gebeurt dit vanzelf bij elke wijziging).
4. De app staat op **https://app.recepkes.nl** (eigen domein, zie hieronder) en ook nog op `https://mrhaver.github.io/chef-vijverweg/`, dat doorstuurt naar het eigen domein.

**Eigen domein:** de app gebruikt relatieve paden (`VITE_BASE=./`), dus dezelfde build werkt op beide adressen.
DNS bij de registrar: een CNAME `app` → `mrhaver.github.io`.
Daarna repo → **Settings → Pages → Custom domain**: `app.recepkes.nl` en *Enforce HTTPS* aan.
In Supabase onder **Authentication → URL Configuration**: *Site URL* `https://app.recepkes.nl` en `https://app.recepkes.nl/**` bij de *Redirect URLs*.

> Gratis GitHub Pages vereist een openbare repo. Dat is veilig: je recepten staan niet in de code
> maar in Supabase, beschermd per huishouden. De *publishable key* is bedoeld om openbaar te zijn.

### 3. Op je telefoon

- **iPhone**: open de link in Safari → deelknop → *Zet op beginscherm*
- **Android**: open in Chrome → menu ⋮ → *App installeren*

Maak een account, maak een huishouden aan en deel de uitnodigingscode (onder *Meer*) met je huisgenoten.

### 4. AI-fotoherkenning (optioneel)

Zonder deze stap leest de app foto's met gratis tekstherkenning op de telefoon. Met deze stap leest Claude Haiku 5.5 het recept (veel nauwkeuriger) en koppelt het de ingrediënten aan je bestaande lijst. Kosten: ongeveer € 0,001 per foto.

1. Maak een API-key op [console.anthropic.com](https://console.anthropic.com) en zet er wat tegoed op.
2. Supabase > **Edge Functions > Secrets**: voeg `ANTHROPIC_API_KEY` toe met die key. Zet de key nooit in de code of in een chat.

De functies `recipe-from-photo` (foto's) en `recipe-from-url` (links naar websites en Instagram) en de bijbehorende tabellen worden automatisch gedeployed.

De function haalt de pagina zelf op, controleert de link (geen rare adressen, IP-adressen of andere poorten) en leest bij de meeste receptensites de receptgegevens (schema.org) uit. Bij Instagram wordt het onderschrift van een openbaar bericht gelezen. Kosten: ongeveer € 0,001 tot € 0,003 per link.

Elk huishouden heeft een abonnement (`households.plan`): `gratis` = 5 AI-foto's en 20 AI-links per dag, `onbeperkt` = geen limiet. Is de limiet op, dan valt de app terug op de tekstherkenning op de telefoon (foto's) of op de receptgegevens van de website zelf (links). Een huishouden onbeperkt maken:

```sql
update households set plan = 'onbeperkt' where name = 'Vijverweg 10';
```

Leden kunnen hun eigen abonnement niet wijzigen. Voor een betaald abonnement later: voeg een rij toe aan `plans` en zet `plan`/`plan_until` vanuit een betaal-webhook (bv. Stripe) met de service role.

## Beta en productie

Elke push naar `main` gaat eerst naar **beta** en pas na jouw akkoord naar **productie**.

| | Beta | Productie |
|---|---|---|
| App | https://beta-app.recepkes.nl (repo `mrhaver/recepkes-beta`, branch `gh-pages`) | https://app.recepkes.nl |
| Supabase | project `recepkes-beta` (wordt bij de eerste run automatisch aangemaakt) | `pmgumfcxelormzlackpa` |
| Uitrollen | automatisch | na **Review deployments → Approve** bij de run in Actions |

- De beta-app heeft een oranje **BETA**-label, ook op het icoon (`beta-icons/`), en heet op je beginscherm *Recepkes β*.
- De eerste gebruiker die in beta inlogt, wordt bij de volgende uitrol beheerder; huishoudens van beheerders krijgen daar Chef-kok.
- Wacht een oudere versie nog op akkoord als er een nieuwe binnenkomt, dan vervalt de oudere.
- Een gepauzeerd beta-project (gratis projecten pauzeren na een week stilte) wordt bij de volgende uitrol weer aangezet.

Benodigde GitHub-geheimen: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `BACKUP_PASSWORD` (productie),
`SUPABASE_BETA_DB_PASSWORD`, `ANTHROPIC_API_KEY_BETA` en `BETA_PAGES_TOKEN` (beta). De Anthropic-key van productie
staat alleen in Supabase (Edge Functions → Secrets). De GitHub-omgeving `productie` heeft jou als *required reviewer*.
De Supabase GitHub-koppeling moet uit staan, anders komen migraties zonder akkoord op productie.

## Database en Edge Functions automatisch bijwerken

Bij elke push naar `main` doet de workflow **Publiceren (database, functions en app)**:

1. testen en de app bouwen;
2. alleen als er nieuwe migraties zijn: een **versleutelde back-up** van de database maken (30 dagen bewaard bij de run) en daarna de migraties uit [`supabase/migrations`](supabase/migrations) uitvoeren;
3. de Edge Functions uit [`supabase/functions`](supabase/functions) deployen;
4. de app publiceren.

Mislukt stap 2 of 3, dan wordt de app niet gepubliceerd. Supabase houdt bij welke migraties al zijn gedraaid, dus elke migratie draait maar één keer.

**Eenmalig instellen:** repo → **Settings → Secrets and variables → Actions → New repository secret** (alleen zichtbaar voor de eigenaar, in een desktopbrowser):

| Naam | Waar vind je het |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | supabase.com → je account (rechtsboven) → **Access Tokens** → *Generate new token* |
| `SUPABASE_DB_PASSWORD` | het databasewachtwoord van je project. Kwijt? **Project Settings → Database → Reset database password** |
| `BACKUP_PASSWORD` | zelf verzinnen, een lang wachtwoord. Hiermee wordt de back-up versleuteld; bewaar het goed |

Zonder de eerste twee wordt alleen de app gepubliceerd. Zonder `BACKUP_PASSWORD` worden er geen migraties uitgevoerd.

**Databasewijziging maken:** voeg een bestand toe aan `supabase/migrations/` met een tijdstempel ervoor (bv. `20261215120000_iets.sql`) en zet in `supabase/rollbacks/` een bestand met dezelfde naam dat de wijziging ongedaan maakt.

### Rollback

**Actions → Rollback → Run workflow**, vul in:

- *Migratie*: het versienummer om terug te draaien, bv. `20261209211800` (het script uit `supabase/rollbacks/` wordt als nieuwe migratie toegevoegd);
- en/of *Edge Functions terugzetten naar commit*: de commit waarvan de functies weer live moeten;
- *bevestig*: `ROLLBACK`.

De workflow zet de wijziging op `main` en start daarna *Publiceren*, inclusief back-up vooraf.

### Back-up terugzetten

Download bij de run onder **Artifacts** het bestand `database-backup-run-…` en pak het uit:

```bash
gpg -d backup-voor-run-123.tar.gz.gpg | tar xz
```

Je krijgt `backup/schema.sql` en `backup/data.sql`. Terugzetten kan in de Supabase **SQL Editor** of met `psql`; doe dit alleen als het echt nodig is (vraag gerust om hulp).

## Lokaal ontwikkelen

```bash
cp .env.example .env.local   # vul de Supabase-gegevens in
npm install
npm run dev                  # http://localhost:5173
npm test                     # unit tests
npm run build                # productiebuild in dist/
```

## Structuur

```
src/
  pages/            schermen (Recepten, Weekmenu, Boodschappen, Ingrediënten, Meer, Gedeeld)
  components/       RecipeForm (toevoegen en bewerken)
  import/           importbronnen voor recepten (zie hieronder)
  lib/api.ts        alle database-aanroepen
  lib/quantity.ts   hoeveelheden parsen, omrekenen en tonen
supabase/migrations  databasewijzigingen (automatisch uitgevoerd)
supabase/rollbacks   scripts om een migratie ongedaan te maken
supabase/functions   Edge Functions (AI voor foto's en links)
```

## Later uitbreiden: recepten importeren

Elke manier om een recept toe te voegen is een *importer* in `src/import/` die een `RecipeDraft`
oplevert. Die draft opent in het normale receptformulier, zodat je altijd kunt controleren voor je opslaat.
Nu zijn er `manual.ts` (zelf invoeren) en `photo.ts` (foto → tekstherkenning met Tesseract.js → `parseRecipeText.ts`). Ideeën voor later:

| Importer | Hoe |
|---|---|
| Link van website | Pagina ophalen (via een Supabase Edge Function i.v.m. CORS) en de `schema.org/Recipe`-gegevens uitlezen die de meeste receptsites hebben |
| Betere fotoherkenning | Een AI-model (via een Supabase Edge Function) voor handschrift en lastige opmaak |
| Geplakte tekst | Tekst uit WhatsApp/notities door `parseRecipeText` halen (de ontleder bestaat al) |

Een nieuwe importer toevoegen = een bestand in `src/import/` dat `RecipeImporter` implementeert en het
registreren in `src/import/index.ts`. Zodra er meer dan één is, toont *+ Nieuw* automatisch een keuzescherm.

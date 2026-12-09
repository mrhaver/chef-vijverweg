# 👨‍🍳 Chef Vijverweg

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
2. Ga naar **SQL Editor**, plak de inhoud van [`supabase/schema.sql`](supabase/schema.sql) en klik **Run**.
3. Ga naar **Project Settings → API** en noteer de **Project URL** en de **publishable key**.
4. Optioneel: zet onder **Authentication → Sign In / Providers → Email** de optie *Confirm email* uit,
   dan hoef je na het aanmelden niet eerst je e-mail te bevestigen.
   Laat je hem aan, zet dan onder **Authentication → URL Configuration** de *Site URL* op je app-adres
   (zie stap 2).

### 2. GitHub Pages (hosting)

1. Zet de Project URL en de **publishable key** in `.env.production` (de *secret key* nooit!).
2. Repo → **Settings → Pages** → bij *Source* kies **GitHub Actions**.
3. Ga naar **Actions** → *Publiceren naar GitHub Pages* → **Run workflow** (daarna gebeurt dit vanzelf bij elke wijziging).
4. De app staat op `https://<jouw-gebruikersnaam>.github.io/chef-vijverweg/`.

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
3. Supabase > **SQL Editor**: draai `supabase/ai.sql` (abonnementen, daglimiet en verbruik).
4. Supabase > **Edge Functions > Deploy a new function > Via Editor**: naam `recipe-from-photo`, plak de inhoud van `supabase/functions/recipe-from-photo/index.ts` en klik Deploy.
   Met de CLI kan het ook: `supabase functions deploy recipe-from-photo`.

**Importeren vanaf een link** (website of Instagram) werkt op dezelfde manier:

5. Supabase > **SQL Editor**: draai `supabase/ai-url.sql` (na `ai.sql`).
6. Deploy een tweede function `recipe-from-url` met de inhoud van `supabase/functions/recipe-from-url/index.ts`. Die gebruikt dezelfde `ANTHROPIC_API_KEY`.

De function haalt de pagina zelf op, controleert de link (geen rare adressen, IP-adressen of andere poorten) en leest bij de meeste receptensites de receptgegevens (schema.org) uit. Bij Instagram wordt het onderschrift van een openbaar bericht gelezen. Kosten: ongeveer € 0,001 tot € 0,003 per link.

Elk huishouden heeft een abonnement (`households.plan`): `gratis` = 5 AI-foto's en 20 AI-links per dag, `onbeperkt` = geen limiet. Is de limiet op, dan valt de app terug op de tekstherkenning op de telefoon (foto's) of op de receptgegevens van de website zelf (links). Een huishouden onbeperkt maken:

```sql
update households set plan = 'onbeperkt' where name = 'Vijverweg 10';
```

Leden kunnen hun eigen abonnement niet wijzigen. Voor een betaald abonnement later: voeg een rij toe aan `plans` en zet `plan`/`plan_until` vanuit een betaal-webhook (bv. Stripe) met de service role.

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
supabase/schema.sql tabellen, beveiliging (RLS) en functies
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

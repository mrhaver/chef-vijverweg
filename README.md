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

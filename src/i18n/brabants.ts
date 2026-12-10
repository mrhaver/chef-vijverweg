/**
 * Brabants (licht): Nederlands met hier en daar een Brabants woordje.
 * Sleutel = de Nederlandse tekst. Elke tekst uit de app moet hier staan (de test controleert dat);
 * mag hetzelfde blijven als het Nederlands als er niks Brabants aan te maken valt.
 */
export const brabants: Record<string, string> = {
  // Algemeen
  'Laden…': 'Efkes laden…',
  'Bezig…': 'Bezig…',
  Opslaan: 'Opslaan',
  'Opslaan…': 'Opslaan…',
  Annuleren: 'Laat maar',
  Verwijderen: 'Weggooien',
  Bewerken: 'Aanpassen',
  Terug: 'Terug',
  Toevoegen: 'Toevoegen',
  Nieuw: 'Nieuw',
  Naam: 'Naam',
  Datum: 'Datum',
  Taal: 'Taal',
  'Zoeken…': 'Zoeken…',
  '{name} verwijderen': '{name} weggooien',
  '"{name}" verwijderen?': '"{name}" weggooien? Zeker weten?',
  '{n} min': '{n} min',
  '{n} pers.': '{n} pers.',
  '{n} persoon': '{n} persoon',
  '{n} personen': '{n} personen',
  'en nog {n}': 'en nog {n}',
  'Supabase is nog niet ingesteld. Zie de README voor de stappen (VITE_SUPABASE_URL en VITE_SUPABASE_ANON_KEY).':
    'Supabase is nog nie ingesteld. Kijk efkes in de README (VITE_SUPABASE_URL en VITE_SUPABASE_ANON_KEY).',

  // Menu
  Recepten: 'Recepkes',
  Weekmenu: 'Weekmenu',
  Boodschappen: 'Boodschappen',
  Ingrediënten: 'Ingrediënten',
  Meer: 'Meer',

  // Inloggen en huishouden
  'Al je recepkes bij elkaar: met boodschappenlijst en weekmenu voor het hele huis.':
    'Al oew recepkes bij mekaar: mét boodschappenlijst en weekmenu voor het hele huis.',
  'E-mail': 'E-mail',
  Wachtwoord: 'Wachtwoord',
  Inloggen: 'Inloggen',
  'Account aanmaken': 'Account aanmaken',
  'Nog geen account? Maak er een aan': 'Nog gin account? Maak er ene aan',
  'Ik heb al een account': 'Ik heb al een account',
  'E-mail of wachtwoord klopt niet.': 'E-mail of wachtwoord klopt nie.',
  'Check je e-mail om je account te bevestigen, en log daarna in.':
    'Kijk efkes in oew mail om oew account te bevestigen, en log daarna in.',
  'Welkom!': 'Welkom, kom d’r in!',
  'Recepten, boodschappenlijst en weekmenu deel je met je huishouden.':
    'Recepkes, boodschappenlijst en weekmenu deelde ge mee oew huishouden.',
  'Jouw naam': 'Oew naam',
  'bv. Frank': 'bv. Frank',
  'Nieuw huishouden': 'Nieuw huishouden',
  'Naam huishouden': 'Naam huishouden',
  'bv. Familie Jansen': 'bv. Familie Jansen',
  Aanmaken: 'Aanmaken',
  'Aansluiten met code': 'Aanschuiven mee een code',
  Uitnodigingscode: 'Uitnodigingscode',
  'bv. 3FA9C21B': 'bv. 3FA9C21B',
  Aansluiten: 'Aanschuiven',
  Uitloggen: 'Houdoe (uitloggen)',
  'Je bent al lid van een huishouden. Lukt het niet om verder te gaan, zie de melding hieronder.':
    'Ge zit al in een huishouden. Lukt het nie om verder te gaan, kijk dan efkes naar de melding hieronder.',
  'Huishouden kon niet geladen worden: {error}': 'Huishouden kon nie geladen worden: {error}',

  // Meer
  'Huishouden: {name}': 'Huishouden: {name}',
  'Iemand uitnodigen': 'Iemand uitnodigen',
  Leden: 'Wie d’r bij hoort',
  Naamloos: 'Naamloos',
  '(jij)': '(gij)',
  'Ingelogd als {name} ({email})': 'Ingelogd as {name} ({email})',
  'Op je beginscherm zetten': 'Op oew beginscherm zetten',
  'iPhone: open in Safari → deelknop → "Zet op beginscherm". Android: Chrome-menu (⋮) → "App installeren".':
    'iPhone: open in Safari → deelknop → "Zet op beginscherm". Android: Chrome-menu (⋮) → "App installeren".',
  'Uitnodiging voor Recepkes': 'Uitnodiging voor Recepkes',
  'Uitnodiging gekopieerd': 'Uitnodiging gekopieerd',
  'Doe mee met ons huishouden "{name}" in Recepkes! Dan delen we recepten, de boodschappenlijst en het weekmenu. Je code is {code}.':
    'Kom d’r gezellig bij in ons huishouden "{name}" op Recepkes! Dan delen we recepkes, de boodschappenlijst en het weekmenu. Oew code is {code}.',

  // Recepten
  'Zoek op naam of ingrediënt, bv. kip paprika': 'Zoek op naam of ingrediënt, bv. kip paprika',
  'Nog geen recepten.': 'Nog gin recepkes.',
  'Voeg je eerste recept toe': 'Zet oew eerste recepke d’r in',
  'Geen recepten gevonden.': 'Gin recepkes gevonden.',
  'Bron: {source}': 'Bron: {source}',
  'Op de boodschappenlijst gezet': 'Staat op de boodschappenlijst',
  'Op boodschappenlijst ({n} pers.)': 'Op de boodschappenlijst ({n} pers.)',
  Inplannen: 'Inplannen',
  'Plan in': 'Plan in',
  'Toegevoegd aan weekmenu': 'Staat op ’t weekmenu',
  Delen: 'Delen',
  'Deel recept via link': 'Deel dit recepke',
  'Deellink uitzetten': 'Deellink uitzetten',
  'Link gekopieerd': 'Link gekopieerd',
  'Deellink uitgezet': 'Deellink staat uit',
  'Recept verwijderen': 'Recepke weggooien',
  Bereiding: 'Bereiding',
  'Bekijk het hele recept, met de bereiding en hoeveelheden per aantal personen:':
    'Bekijk ’t hele recepke, mét de bereiding en hoeveelheden per aantal personen:',

  // Gedeeld recept
  'Dit recept is niet (meer) gedeeld.': 'Dit recepke wordt nie (meer) gedeeld.',
  'Naar Recepkes': 'Naar Recepkes',
  'Gedeeld via Recepkes': 'Gedeeld via Recepkes',
  'Bewaar in mijn recepten': 'Bewaar bij mijn recepkes',
  'Log in om dit recept te bewaren': 'Log in om dit recepke te bewaren',

  // Recept toevoegen / bewerken
  'Nieuw recept': 'Nieuw recepke',
  'Recept bewerken': 'Recepke aanpassen',
  Titel: 'Titel',
  'bv. Pasta pesto met kip': 'bv. Pasta pesto mee kip',
  'Korte omschrijving': 'Korte omschrijving',
  Personen: 'Personen',
  'Bereidingstijd (min)': 'Bereidingstijd (min)',
  Labels: 'Labels',
  'bv. pasta (Enter om toe te voegen)': 'bv. pasta (Enter om toe te voegen)',
  Ingrediënt: 'Ingrediënt',
  Hoeveelheid: 'Hoeveelheid',
  Eenheid: 'Eenheid',
  Opmerking: 'Opmerking',
  'Staat al in je ingrediëntenlijst': 'Staat al in oew ingrediëntenlijst',
  'Nieuw ingrediënt, afdeling:': 'Nieuw ingrediënt, afdeling:',
  Extra: 'Extra',
  Bron: 'Bron',
  "bv. Boek 'Koken met Oma', p. 12 of een link": "bv. Boek 'Koken mee Oma', p. 12 of een link",
  'Link naar foto (optioneel)': 'Link naar foto (hoeft nie)',
  'Hoeveelheid "{qty}" bij {name} begrijp ik niet. Gebruik bv. 250, 1,5 of 1/2.':
    'Hoeveelheid "{qty}" bij {name} snap ik nie. Gebruik bv. 250, 1,5 of 1/2.',
  'een ingrediënt': 'een ingrediënt',
  'Ingevuld vanaf je foto. Controleer alles even: tekstherkenning maakt soms foutjes.':
    'Ingevuld vanaf oew foto. Kijk alles efkes na: tekstherkenning maakt wel ’ns foutjes.',
  'Herkende tekst bekijken': 'Herkende tekst bekijken',
  'Aantal personen': 'Aantal personen',
  'Minder personen': 'Minder personen',
  'Meer personen': 'Meer personen',
  'Stap omhoog': 'Stap omhoog',
  'Stap omlaag': 'Stap omlaag',
  'Beschrijf de eerste stap…': 'Wa moet er eerst gebeuren?',
  'Stap verwijderen': 'Stap weggooien',
  'Stap hierna invoegen': 'Stap hierna invoegen',
  Stap: 'Stap',
  'Enter gaat naar de volgende stap. Shift+Enter voor een nieuwe regel.':
    'Enter gaat naar de volgende stap. Shift+Enter voor een nieuwe regel.',

  // Nieuw recept: kiezen en importeren
  'Zelf invoeren': 'Zelf intikken',
  'Typ titel, ingrediënten en stappen over uit een boek, foto of website.':
    'Tik titel, ingrediënten en stappen over uit een boek, foto of website.',
  'Van foto': 'Van foto',
  'Maak of kies een foto of screenshot van een recept. De AI leest het uit en koppelt de ingrediënten aan je lijst.':
    'Maak of kies een foto of screenshot van een recepke. De AI leest het uit en koppelt de ingrediënten aan oew lijst.',
  'Van link': 'Van link',
  'Plak een link naar een recept op een website of Instagram. De AI haalt het recept op.':
    'Plak een link naar een recepke op een website of Instagram. De AI haalt het voor oe op.',
  'Voorbereiden…': 'Efkes voorbereiden…',
  "Foto's voorbereiden…": "Foto's voorbereiden…",
  'AI leest het recept…': 'AI leest het recepke…',
  'Tekstherkenning laden…': 'Tekstherkenning laden…',
  'Tekstherkenning laden (eerste keer kan even duren)…': 'Tekstherkenning laden (de eerste keer duurt ’t efkes)…',
  'Foto {n} van {total} lezen…': 'Foto {n} van {total} lezen…',
  'Tekst lezen…': 'Tekst lezen…',
  'Er is (bijna) geen tekst gevonden. Probeer een scherpere foto, recht van boven en met goed licht.':
    'Er is (bekant) gin tekst gevonden. Probeer een scherpere foto, recht van boven en mee goed licht.',
  'Geen foto gekozen': 'Gin foto gekozen',
  'Je bent offline, dus de tekst is op je telefoon gelezen. Controleer alles even: tekstherkenning maakt soms foutjes.':
    'Ge zijt offline, dus de tekst is op oew telefoon gelezen. Kijk alles efkes na: tekstherkenning maakt wel ’ns foutjes.',
  'Ingelezen door AI. Controleer alles even voor je opslaat.': 'Ingelezen door AI. Kijk alles efkes na voor ge opslaat.',
  'Daarom is de tekst nu op je telefoon gelezen.': 'Daarom is de tekst nu op oew telefoon gelezen.',
  'De AI was niet beschikbaar, daarom is de tekst op je telefoon gelezen.':
    'De AI was d’r nie, daarom is de tekst op oew telefoon gelezen.',
  'Controleer alles even: tekstherkenning maakt soms foutjes.': 'Kijk alles efkes na: tekstherkenning maakt wel ’ns foutjes.',
  'Je huishouden kan vandaag nog {n} foto laten lezen.': 'Oew huishouden kan vandaag nog {n} foto laten lezen.',
  "Je huishouden kan vandaag nog {n} foto's laten lezen.": "Oew huishouden kan vandaag nog {n} foto's laten lezen.",
  'Je huishouden kan vandaag nog {n} link laten lezen.': 'Oew huishouden kan vandaag nog {n} link laten lezen.',
  'Je huishouden kan vandaag nog {n} links laten lezen.': 'Oew huishouden kan vandaag nog {n} links laten lezen.',
  'Plak eerst een link.': 'Plak d’r eerst een link in.',
  'Dit is geen geldige link. Kopieer de link van de pagina en plak hem hier.':
    'Da’s gin goei link. Kopieer de link van de pagina en plak ’m hier.',
  'Alleen links die met http:// of https:// beginnen worden ondersteund.':
    'Alleen links die mee http:// of https:// beginnen werken.',
  '"{host}" is geen geldig websiteadres.': '"{host}" is gin goei websiteadres.',
  'Pagina ophalen…': 'Pagina ophalen…',
  'Recept ophalen en lezen…': 'Recepke ophalen en lezen…',
  'Het recept is daarom zonder AI overgenomen van de website. Controleer de ingrediënten even.':
    'Het recepke is daarom zonder AI overgenomen van de website. Kijk de ingrediënten efkes na.',
  'Deze AI-functie is nog niet ingesteld in Supabase.': 'Deze AI-functie is nog nie ingesteld in Supabase.',
  'De AI gaf een fout.': 'De AI gaf een fout.',
  'De AI-functie is niet bereikbaar. Controleer je internetverbinding.':
    'De AI-functie is nie bereikbaar. Kijk efkes naar oew internetverbinding.',
  'Leeg antwoord van de AI.': 'De AI gaf gin antwoord.',
  'Plakken lukt niet automatisch. Houd het veld ingedrukt en kies Plakken.':
    'Plakken lukt nie vanzelf. Houd het veld ingedrukt en kies Plakken.',
  'Onbeperkt AI-foto’s': 'Onbeperkt AI-foto’s',
  'Onbeperkt AI-links': 'Onbeperkt AI-links',
  'Nog {n} van {limit} AI-foto’s vandaag': 'Nog {n} van {limit} AI-foto’s vandaag',
  'Nog {n} van {limit} AI-links vandaag': 'Nog {n} van {limit} AI-links vandaag',
  'AI-limiet voor vandaag bereikt, de tekst wordt op je telefoon gelezen':
    'AI-limiet voor vandaag is op, de tekst wordt op oew telefoon gelezen',
  'AI-limiet voor links bereikt voor vandaag': 'AI-limiet voor links is op voor vandaag',
  'Dit duurt meestal 5 tot 15 seconden.': 'Dit duurt meestal 5 tot 15 seconden.',
  'De foto wordt alleen gelezen, niet bewaard.': 'De foto wordt alleen gelezen, nie bewaard.',
  'Link naar het recept': 'Link naar ’t recepke',
  'https://… of instagram.com/p/…': 'https://… of instagram.com/p/…',
  Plakken: 'Plakken',
  'Werkt met de meeste receptensites en openbare Instagram-berichten (recept in het onderschrift).':
    'Werkt mee de meeste receptensites en openbare Instagram-berichten (recepke in ’t onderschrift).',
  'Andere manier': 'Toch anders',
  Ophalen: 'Ophalen',
  "Tip voor foto's: leg het boek plat, fotografeer recht van boven met goed licht. Staat het recept op twee pagina's? Kies dan beide foto's tegelijk.":
    "Tip voor foto's: leg het boek plat, fotografeer recht van boven mee goed licht. Staat het recepke op twee pagina's? Kies dan allebei de foto's tegelijk.",

  // Ingrediënten
  'Ingrediënt bewerken': 'Ingrediënt aanpassen',
  'Nieuw ingrediënt': 'Nieuw ingrediënt',
  'Categorie / afdeling': 'Categorie / afdeling',
  'Standaard eenheid': 'Standaard eenheid',
  'Dit ingrediënt bestaat al.': 'Dit ingrediënt hedde al.',
  'Dit ingrediënt wordt nog in een recept gebruikt.': 'Dit ingrediënt zit nog in een recepke.',
  'Ingrediënten worden automatisch toegevoegd als je een recept opslaat. Je kunt ze hier ook zelf aanmaken.':
    'Ingrediënten komen d’r vanzelf bij as ge een recepke opslaat. Ge kunt ze hier ook zelf aanmaken.',

  // Boodschappen
  'Boodschappenlijst leegmaken': 'Boodschappenlijst leegmaken',
  Leegmaken: 'Leegmaken',
  'bv. 2 kg aardappels': 'bv. 2 kg patatten',
  'De lijst is leeg. Voeg iets toe of zet een recept op de lijst.':
    'De lijst is leeg. Zet d’r iets op, of zet een recepke op de lijst.',
  'In het mandje ({n})': 'In ’t mandje ({n})',
  Wissen: 'Wissen',
  'De hele boodschappenlijst leegmaken ({n} item)? Dit geldt voor iedereen in je huishouden.':
    'De hele boodschappenlijst leegmaken ({n} item)? Dit geldt voor iedereen in oew huishouden.',
  'De hele boodschappenlijst leegmaken ({n} items)? Dit geldt voor iedereen in je huishouden.':
    'De hele boodschappenlijst leegmaken ({n} items)? Dit geldt voor iedereen in oew huishouden.',

  // Weekmenu
  'Hele week op de boodschappenlijst gezet': 'De hele week staat op de boodschappenlijst',
  Vorige: 'Vorige',
  Volgende: 'Volgende',
  'Week {n}': 'Week {n}',
  '+ Recept kiezen…': '+ Recepke kiezen…',
  'Hele week op boodschappenlijst': 'Hele week op de boodschappenlijst',
  Uitnodiging: 'Uitnodiging',
  'Je zit al in het huishouden "{name}". Je kunt maar bij één huishouden tegelijk horen.':
    'Ge zit al in het huishouden "{name}". Ge kunt maar bij één huishouden tegelijk horen.',
  'Je bent uitgenodigd voor een huishouden! Maak een account aan (of log in), dan sluit je daarna meteen aan.':
    'Ge zijt uitgenodigd voor een huishouden! Maak een account aan (of log in), dan schuift ge daarna meteen aan.',
  'Bestaat al': 'Die is d’r al',
  Beheer: 'Beheer',
  'Deze lijsten gelden voor alle huishoudens. Hernoemen werkt meteen door in alle ingrediënten en boodschappenlijsten.':
    'Deze lijsten gelden voor alle huishoudens. Hernoemen werkt meteen door in alle ingrediënten en boodschappenlijsten.',
  'Categorieën (afdelingen)': 'Categorieën (afdelingen)',
  Eenheden: 'Eenheden',
  '"{name}" weghalen? Recepten die deze eenheid al gebruiken, houden hem.':
    '"{name}" weghalen? Recepkes die deze eenheid al gebruiken, houden ’m gewoon.',
  '"{name}" weghalen? Ingrediënten in deze categorie gaan naar "{target}".':
    '"{name}" weghalen? Ingrediënten uit deze categorie gaan naar "{target}".',
  Omhoog: 'Omhoog',
  Omlaag: 'Omlaag',
  'Nieuwe naam': 'Nieuwe naam',
  'Huishoudens en abonnementen': 'Huishoudens en abonnementen',
  '{members} leden · {recipes} recepten · {ai} AI-imports vandaag': '{members} leden · {recipes} recepkes · {ai} AI-imports vandaag',
  Abonnement: 'Abonnement',
  'Categorieën, eenheden en abonnementen voor alle huishoudens.': 'Categorieën, eenheden en abonnementen voor alle huishoudens.',
  'De chat is nog niet ingesteld in Supabase.': 'De chat is nog nie ingesteld in Supabase.',
  Chef: 'Chefke',
  'Ik wil een recept toevoegen': 'Ik wil een recepke toevoegen',
  'Maak een weekmenu voor me': 'Maak efkes een weekmenu voor me',
  'Wat zullen we vandaag eten?': 'Wat eten we vandaag?',
  'Geef me een idee voor iets nieuws': 'Heb ge een idee voor iets nieuws?',
  'Nieuw gesprek': 'Opnieuw beginnen',
  'Hoi {name}! Wat wil je doen?': 'Hoi {name}! Wa wilde gij doen?',
  'Hoi! Wat wil je doen?': 'Hoi! Wa wilde gij doen?',
  'Ik kan je helpen met recepten toevoegen, een weekmenu maken, ideeën en de boodschappenlijst.':
    'Ik help oe mee recepkes toevoegen, een weekmenu maken, ideeën en de boodschappenlijst.',
  'Chef denkt na…': 'Chefke is aan ’t denken…',
  'Daglimiet bereikt, morgen weer!': 'Daglimiet bereikt, morgen weer!',
  'Vraag het aan Chef…': 'Vraag ’t aan Chefke…',
  Bericht: 'Bericht',
  Versturen: 'Versturen',
  'Nog {n} van {limit} berichten vandaag': 'Nog {n} van {limit} berichten vandaag',
  'Dit recept is voorgesteld door Chef. Kijk het even na en sla het op.':
    'Dit recepke komt van Chefke. Kijk ’t efkes na en sla ’t op.',
  Gedaan: 'Gedaan',
  Openen: 'Openen',
  'Voorstel weekmenu': 'Voorstel weekmenu',
  'Bekijk weekmenu': 'Bekijk weekmenu',
  'Zet in weekmenu': 'Zet in weekmenu',
  'Bekijken en opslaan': 'Bekijken en opslaan',
  'Voor de boodschappenlijst': 'Voor de boodschappenlijst',
  'Bekijk lijst': 'Bekijk lijst',
  'Op de boodschappenlijst': 'Op de boodschappenlijst',
  '{n} ingrediënt': '{n} ingrediënt',
  '{n} ingrediënten': '{n} ingrediënten',
  '{n} stap': '{n} stap',
  '{n} stappen': '{n} stappen',
  'Menu onderaan': 'Menu onderaan',
  'Kies wat je onderin wilt zien (hooguit {n}). De rest vind je hier onder Meer.':
    'Kies wa ge onderin wilt zien (hooguit {n}). De rest vinde gij hier onder Meer.',
  'Chat-meldingen': 'Chat-meldingen',
  Status: 'Status',
  Open: 'Open',
  Afgehandeld: 'Afgehandeld',
  'Gesprekken waarin Chef niet verder kon. Kopieer ze en plak ze in een gesprek met Claude, of schrijf zelf een les hieronder.':
    'Gesprekken waarin Chefke vastliep. Kopieer ze en plak ze in een gesprek mee Claude, of schrijf zelf een les hieronder.',
  'Geen meldingen.': 'Gin meldingen.',
  Gekopieerd: 'Gekopieerd',
  'Alles kopiëren': 'Alles kopiëren',
  'gemeld door Chef': 'gemeld door Chefke',
  'gemeld door gebruiker': 'gemeld door gebruiker',
  Heropenen: 'Heropenen',
  'Gesprek bekijken': 'Gesprek bekijken',
  Gebruiker: 'Gebruiker',
  'Lessen voor Chef': 'Lessen voor Chefke',
  'Korte instructies die Chef bij elk gesprek meekrijgt, bv. "Als iemand vraagt naar calorieën: zeg dat de app dat nog niet bijhoudt." Wijzigingen werken meteen.':
    'Korte instructies die Chefke bij elk gesprek meekrijgt, bv. "Als iemand vraagt naar calorieën: zeg dat de app dat nog nie bijhoudt." Wijzigingen werken meteen.',
  Actief: 'Actief',
  'Deze les verwijderen?': 'Deze les weggooien?',
  'Nieuwe les…': 'Nieuwe les…',
  'Nieuwe les': 'Nieuwe les',
  'Les toevoegen': 'Les toevoegen',
  Les: 'Les',
  'Wat wilde je doen? (mag leeg blijven)': 'Wa wilde gij doen? (mag leeg blijven)',
  'Doorgegeven, bedankt!': 'Doorgegeven, merci!',
  'Hier kwam ik niet uit': 'Hier kwam ik nie uit',
  'Hoi {name}!': 'Hoi {name}!',
  'Hoi!': 'Hoi!',
  'Chat met Chef zit niet in jouw abonnement ({plan}). Met Hulpkok of Chef-kok help ik je met weekmenu’s, ideeën en recepten.':
    'Kletsen mee Chefke zit nie in oew abonnement ({plan}). Mee Hulpkok of Chef-kok help ik oe mee weekmenu’s, ideeën en recepkes.',
  'Wat wil je doen?': 'Wa wilde gij doen?',
  'Recept toevoegen': 'Recepke toevoegen',
  'Weekmenu maken': 'Weekmenu maken',
  Boodschappenlijst: 'Boodschappenlijst',
};

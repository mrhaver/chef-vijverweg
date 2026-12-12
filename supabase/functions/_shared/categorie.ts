// Afdeling raden voor een boodschap die (nog) geen bekend ingrediënt is, met een woordenlijst van gewone boodschappen.
// Geen Deno-specifieke code: de app (src/lib/suggest.ts) en de Edge Function 'boodschap' gebruiken dit allebei.

/** Normalisatie voor vergelijken: kleine letters, geen accenten, meervoud en dubbele letters weg. */
export function sleutel(name: string): string {
  let s = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, '');
  s = s.replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (s.length > 4) s = s.replace(/jes?$/, ''); // verkleinwoorden: spruitjes -> spruit, broodje -> brood (uitje -> uit, zie zoek())
  if (s.length > 3) s = s.replace(/en$/, '').replace(/([^us])s$/, '$1'); // uien -> ui, wortels -> wortel (saus blijft saus)
  return s.replace(/([a-z])\1/g, '$1'); // tomaat/tomat, aardappel/aardapel
}

// Per afdeling (standaardnamen; de beheerder kan ze hernoemen: dan raden we niets voor die afdeling)
const WOORDEN: Record<string, string> = {
  'Groente & fruit': `aardappel krieltje ui sjalot knoflook wortel peen winterpeen prei paprika tomaat komkommer courgette aubergine
    broccoli bloemkool spruit spinazie sla ijsbergsla rucola andijvie boerenkool witlof champignon paddenstoel sperzieboon peultje
    avocado citroen limoen sinaasappel mandarijn appel peer banaan druif aardbei framboos bes kiwi mango ananas meloen
    watermeloen gember selderij bleekselderij radijs biet venkel pompoen lenteui tauge pastinaak knolselderij rabarber kers pruim
    perzik nectarine grapefruit groente fruit zuurkool spitskool rodekool witte kool chinese kool paksoi`,
  'Vlees & vis': `kip kipfilet kippendij kippenpoot gehakt biefstuk steak varkenshaas speklap spek spekje bacon ham worst rookworst
    braadworst salami chorizo shoarma hamburger burger schnitzel slavink rollade lamsvlees vlees zalm kabeljauw tonijn garnaal
    mossel vis pangasius makreel haring kibbeling scampi tilapia forel kalkoen eend kotelet karbonade riblap sucadelap filet
    tartaar fricandeau`,
  'Zuivel & eieren': `melk karnemelk yoghurt kwark vla room slagroom kookroom creme fraiche zure room boter roomboter margarine
    halvarine kaas geitenkaas feta mozzarella parmezaan parmigiano ricotta mascarpone ei eier cottage cheese skyr zuivel
    brie camembert gouda smeerkaas`,
  'Brood & bakkerij': `brood bol stokbrood croissant beschuit krentenbol pistolet wrap tortilla pita naan cracker knackebrod
    ontbijtkoek cake taart toast casino bagel`,
  'Droge waren': `pasta spaghetti macaroni penne fusilli tagliatelle lasagne noedel mie rijst couscous bulgur quinoa meel bloem
    suiker basterdsuiker havermout muesli cornflakes cruesli ontbijtgranen pindakaas hagelslag jam honing chocolade chips noot
    pinda amandel walnoot cashew rozijn koek drop snoep paneermeel bakpoeder gist maizena bouillon olie olijfolie azijn
    zonnebloemolie popcorn wafel stroopwafel`,
  'Kruiden & specerijen': `zout peper kerrie paprikapoeder komijn kaneel nootmuskaat oregano tijm rozemarijn basilicum peterselie
    koriander bieslook dille laurier chilivlok kruidenmix specerij kurkuma saffraan vanille munt kruiden`,
  'Conserven & sauzen': `ketchup mayonaise mayo mosterd sambal saus pesto passata tomatenpuree kidneyboon bruine boon witte boon
    kikkererwt linze mais olijf augurk kapper kokosmelk soep dressing piccalilly appelmoes ketjap sojasaus currysaus
    knoflooksaus satesaus pindasaus`,
  Diepvries: `diepvries ijs pizza friet frites kroket frikandel bitterbal doperwt ijsblokje`,
  Dranken: `water spa bier wijn cola frisdrank sap limonade siroop ranja koffie thee icetea energiedrank tonic prosecco jenever
    whisky sinas fanta sprite smoothie appelsap jus`,
  Huishouden: `wcpapier toiletpapier keukenrol afwasmiddel wasmiddel vaatwastablet tandpasta shampoo zeep deodorant vuilniszak
    aluminiumfolie folie bakpapier batterij luier tissue schoonmaakmiddel allesreiniger wasverzachter sponsje`,
};
// Niet-eten past in "Huishouden" of "Drogisterij" als die afdeling bestaat, anders Overig
const ALTERNATIEF: Record<string, string[]> = { Huishouden: ['Huishouden', 'Drogisterij', 'Drogisterij & huishouden'] };

const LIJST = new Map<string, string>();
for (const [cat, words] of Object.entries(WOORDEN)) {
  for (const w of words.split(/\s+/).filter(Boolean)) LIJST.set(sleutel(w), cat);
}
// Woorden van twee delen ("zure room", "witte boon") ook als geheel
for (const [cat, words] of Object.entries(WOORDEN)) {
  const flat = words.replace(/\s+/g, ' ').trim().split(' ');
  for (let i = 0; i < flat.length - 1; i++) LIJST.set(sleutel(`${flat[i]} ${flat[i + 1]}`), LIJST.get(sleutel(`${flat[i]} ${flat[i + 1]}`)) ?? cat);
}
// Voor samengestelde woorden ("rundergehakt", "volkorenbrood"): langste bekende woord aan het eind, van minstens 4 letters
const ACHTERVOEGSELS = [...LIJST.keys()].filter((k) => k.length >= 4 && !k.includes(' ')).sort((a, b) => b.length - a.length);

function kies(cat: string, categories: string[]): string | null {
  const opties = ALTERNATIEF[cat] ?? [cat];
  const lower = new Map(categories.map((c) => [c.toLowerCase(), c]));
  for (const o of opties) {
    const found = lower.get(o.toLowerCase());
    if (found) return found;
  }
  return null;
}

function zoek(woord: string): string | null {
  const k = sleutel(woord);
  if (!k) return null;
  if (LIJST.has(k)) return LIJST.get(k)!;
  // Verkleinwoord met -tje/-pje: uitje -> ui, boompje -> boom
  if (/[tp]$/.test(k) && LIJST.has(k.slice(0, -1))) return LIJST.get(k.slice(0, -1))!;
  const suffix = ACHTERVOEGSELS.find((s) => k.length > s.length && k.endsWith(s));
  return suffix ? LIJST.get(suffix)! : null;
}

/** Afdeling voor een boodschap, alleen als die afdeling in de lijst van de app staat; anders null. */
export function raadCategorie(name: string, categories: string[]): string | null {
  const clean = name.toLowerCase().replace(/[-–]/g, '').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  // Eerst de hele naam, dan het laatste woord (in het Nederlands meestal het hoofdwoord), dan de rest
  const tries = [clean.replace(/\s+/g, ' '), ...words.slice().reverse()];
  for (const t of tries) {
    const cat = zoek(t);
    if (cat) {
      const chosen = kies(cat, categories);
      if (chosen) return chosen;
    }
  }
  return null;
}

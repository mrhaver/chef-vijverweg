// Gesproken of getypte boodschappen ("twee kilo patatten, melk en 6 eieren") omzetten
// naar losse items voor de boodschappenlijst. Gebruikt door de Edge Function "boodschap".

export interface BoodschapItem {
  name: string;
  quantity: number | null;
  unit: string | null;
}

export const MAX_TEKST = 300;
export const MAX_ITEMS = 20;

const GETALLEN: Record<string, number> = {
  een: 1, één: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10,
  elf: 11, twaalf: 12, twintig: 20, half: 0.5, halve: 0.5, anderhalf: 1.5, anderhalve: 1.5,
};

const EENHEDEN: Record<string, string> = {
  g: 'g', gr: 'g', gram: 'g', grammetjes: 'g', ons: 'ons',
  kg: 'kg', kilo: 'kg', kilos: 'kg', "kilo's": 'kg', kilogram: 'kg',
  ml: 'ml', milliliter: 'ml', dl: 'dl', deciliter: 'dl', l: 'l', liter: 'l', liters: 'l',
  el: 'el', eetlepel: 'el', eetlepels: 'el', tl: 'tl', theelepel: 'tl', theelepels: 'tl',
  stuk: 'stuk', stuks: 'stuk',
  blik: 'blik', blikje: 'blik', blikjes: 'blik', blikken: 'blik',
  pak: 'pak', pakje: 'pak', pakjes: 'pak', pakken: 'pak',
  bos: 'bos', bosje: 'bos', bosjes: 'bos', bossen: 'bos',
  zak: 'zak', zakje: 'zak', zakjes: 'zak', zakken: 'zak',
  fles: 'fles', flesje: 'fles', flesjes: 'fles', flessen: 'fles',
};

function getal(woord: string): number | null {
  const w = woord.toLowerCase();
  if (w in GETALLEN) return GETALLEN[w];
  const s = w.replace(',', '.').replace('½', '.5');
  if (/^\d+(\.\d+)?$|^\.5$/.test(s)) return Number(s);
  const breuk = s.match(/^(\d+)\/(\d+)$/);
  if (breuk && Number(breuk[2]) > 0) return Number(breuk[1]) / Number(breuk[2]);
  return null;
}

/** Zet de tekst om in items. Lege of onzinnige stukken worden overgeslagen. */
export function parseBoodschappen(tekst: string): BoodschapItem[] {
  let s = (tekst ?? '').slice(0, MAX_TEKST).replace(/\s+/g, ' ').trim();
  // "Zet melk op de boodschappenlijst" → "melk"
  s = s.replace(/^(zet|doe|schrijf)\s+/i, '');
  s = s.replace(/[.!?]+$/, '');
  s = s.replace(/\s+(op|aan|bij)\s+(de|mijn|ons|onze|m'n)?\s*(boodschappen)?(lijst|lijstje)\s*$/i, '');

  const delen = s.split(/\s*[,;\n+]\s*|\s+(?:en|plus|and)\s+/i);
  const items: BoodschapItem[] = [];
  for (const deel of delen) {
    const woorden = deel.trim().split(' ').filter(Boolean);
    if (!woorden.length) continue;
    let quantity: number | null = null;
    let unit: string | null = null;
    // "2kg" → "2" "kg"
    const vast = woorden[0].match(/^(\d+(?:[.,]\d+)?)([a-z]+)$/i);
    if (vast && EENHEDEN[vast[2].toLowerCase()]) woorden.splice(0, 1, vast[1], vast[2]);

    if (woorden.length > 1) {
      const n = getal(woorden[0]);
      if (n !== null) {
        quantity = n;
        woorden.shift();
        // "anderhalve" na een getal komt niet voor; "een halve" wel
        if (woorden.length > 1 && n === 1 && getal(woorden[0]) === 0.5) {
          quantity = 0.5;
          woorden.shift();
        }
      }
    }
    if (woorden.length > 1) {
      const e = EENHEDEN[woorden[0].toLowerCase()];
      if (e) {
        unit = e;
        woorden.shift();
        if (quantity === null) quantity = 1;
        if (woorden.length > 1 && woorden[0].toLowerCase() === 'van') woorden.shift(); // "een zak van chips"
      }
    }
    // "een ons" → 100 g
    if (unit === 'ons') {
      unit = 'g';
      quantity = (quantity ?? 1) * 100;
    }
    // "een melk" → geen aantal; "1 melk" mag wel
    if (quantity === 1 && unit === null && /^(een|één)$/i.test(deel.trim().split(' ')[0])) quantity = null;

    const name = woorden.join(' ').replace(/^(de|het)\s+/i, '').trim().slice(0, 60);
    if (!name || !/\p{L}/u.test(name) || /^(en|plus|and|ook)$/i.test(name)) continue;
    items.push({ name, quantity, unit });
    if (items.length >= MAX_ITEMS) break;
  }
  return items;
}

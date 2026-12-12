// Boodschappen koppelen aan bestaande ingrediënten: precies (ook meervoud/verkleinwoord) of "bedoel je…?" als het bijna klopt.
import { raadCategorie, sleutel } from '../../supabase/functions/_shared/categorie';

export interface KnownItem {
  id: string | null;
  name: string;
  category: string;
}

export type Match =
  | { kind: 'exact'; item: KnownItem }
  | { kind: 'near'; item: KnownItem }
  | { kind: 'none'; category: string | null };

/** Bewerkingsafstand (Levenshtein), met een plafond zodat het snel blijft. */
export function afstand(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

const toegestaan = (len: number) => (len <= 3 ? 0 : len <= 6 ? 1 : 2);

/** Zoekt het ingrediënt dat de gebruiker bedoelt. Zonder treffer: een geraden afdeling (of null). */
export function matchItem(name: string, known: KnownItem[], categories: string[]): Match {
  const lower = name.trim().toLowerCase();
  const key = sleutel(name);
  if (!key) return { kind: 'none', category: null };
  const keyed = known.map((k) => ({ item: k, key: sleutel(k.name) })).filter((k) => k.key);

  const exact = known.find((k) => k.name.trim().toLowerCase() === lower) ?? keyed.find((k) => k.key === key)?.item;
  if (exact) return { kind: 'exact', item: exact };

  // Bijna hetzelfde (typfout), of de naam bevat een bekend ingrediënt als los woord ("verse spinazie")
  let best: { item: KnownItem; d: number } | null = null;
  for (const k of keyed) {
    const max = toegestaan(Math.min(k.key.length, key.length));
    if (!max) continue;
    const d = afstand(key, k.key, max);
    if (d <= max && (!best || d < best.d)) best = { item: k.item, d };
  }
  if (!best) {
    // Losse woorden ("verse spinazi"): per woord precies of met een kleine typfout
    const words = key.split(' ').filter((w) => w.length >= 2);
    if (words.length > 1) {
      for (const k of keyed) {
        if (k.key.includes(' ')) continue;
        for (const w of words) {
          const max = toegestaan(Math.min(k.key.length, w.length));
          const d = w === k.key ? 0 : max ? afstand(w, k.key, max) : max + 1; // korte woorden alleen precies
          // Voorkeur voor een exact woord, daarna voor het langste ingrediënt
          const score = d * 100 - k.key.length;
          if (d <= max && (!best || score < best.d)) best = { item: k.item, d: score };
        }
      }
    }
  }
  if (best) return { kind: 'near', item: best.item };
  return { kind: 'none', category: raadCategorie(name, categories) };
}

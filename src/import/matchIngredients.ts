import type { DraftIngredient } from './types';
import { capitalize } from '../lib/text';

interface Known { name: string; category: string; default_unit?: string | null }

/** Normalisatie voor vergelijken: kleine letters, geen accenten, meervoud en dubbele letters weg. */
export function ingredientKey(name: string): string {
  let s = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '');
  s = s.replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  s = s.replace(/teentjes?$/, '').trim(); // knoflookteentjes -> knoflook
  if (s.length > 3) s = s.replace(/(en|s)$/, ''); // uien -> ui, wortels -> wortel, kippen -> kipp
  return s.replace(/([a-z])\1/g, '$1'); // tomaat/tomat, kipp/kip
}

/** Ingrediënten uit een import koppelen aan bestaande ingrediënten op naam (zonder AI). */
export function matchExisting(lines: DraftIngredient[], known: Known[]): DraftIngredient[] {
  const byKey = new Map<string, Known>();
  for (const k of known) {
    byKey.set(k.name.toLowerCase(), k);
    if (!byKey.has(ingredientKey(k.name))) byKey.set(ingredientKey(k.name), k);
  }
  return lines.map((l) => {
    const k = byKey.get(l.name.trim().toLowerCase()) ?? byKey.get(ingredientKey(l.name));
    if (!k) return { ...l, name: capitalize(l.name) };
    return { ...l, name: k.name, category: k.category, unit: l.unit || k.default_unit || '', existing: true };
  });
}

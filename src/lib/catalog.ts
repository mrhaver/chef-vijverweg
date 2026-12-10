// Systeembrede lijsten (categorieën, eenheden) uit de database, beheerbaar via Meer → Beheer.
// Tot ze geladen zijn gebruiken we de laatst bekende lijst (localStorage) of de standaardlijst.
import { useSyncExternalStore } from 'react';
import { supabase } from './supabase';
import { CATEGORIES, UNITS } from './types';

export interface Catalog {
  categories: string[];
  /** Begint altijd met '' (= geen eenheid) */
  units: string[];
  isAdmin: boolean;
  /** Na de eerste keer laden uit de database */
  loaded: boolean;
}

const CACHE_KEY = 'recepkes-catalogus';

function initial(): Catalog {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    if (Array.isArray(c?.categories) && Array.isArray(c?.units) && c.categories.length) {
      return { categories: c.categories, units: ['', ...c.units.filter(Boolean)], isAdmin: false, loaded: false };
    }
  } catch {
    /* standaardlijst */
  }
  return { categories: [...CATEGORIES], units: [...UNITS], isAdmin: false, loaded: false };
}

let state: Catalog = typeof localStorage === 'undefined'
  ? { categories: [...CATEGORIES], units: [...UNITS], isAdmin: false, loaded: false }
  : initial();
const listeners = new Set<() => void>();

function set(next: Catalog) {
  state = next;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ categories: next.categories, units: next.units }));
  } catch {
    /* geen opslag, niet erg */
  }
  listeners.forEach((l) => l());
}

export const catalog = (): Catalog => state;

export async function loadCatalog(): Promise<void> {
  const [c, u, a] = await Promise.all([
    supabase.from('categories').select('name').order('position').order('name'),
    supabase.from('units').select('name').order('position').order('name'),
    supabase.rpc('is_admin'),
  ]);
  set({
    categories: !c.error && c.data?.length ? c.data.map((r) => r.name as string) : state.categories,
    units: !u.error && u.data?.length ? ['', ...u.data.map((r) => r.name as string)] : state.units,
    isAdmin: a.data === true,
    loaded: true,
  });
}

export function useCatalog(): Catalog {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** Sorteervolgorde van een categorie; onbekende categorieën achteraan. */
export function categoryOrder(categories: string[], name: string): number {
  const i = categories.indexOf(name);
  return i === -1 ? categories.length : i;
}

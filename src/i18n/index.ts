import { brabants } from './brabants';
import { zeeuws } from './zeeuws';

/**
 * Meertaligheid in "gettext-stijl": de Nederlandse tekst is de sleutel.
 * t('Nieuw recept') geeft de vertaling in de gekozen taal, of de Nederlandse tekst als er (nog) geen vertaling is.
 * Variabelen: t('Nog {n} over', { n: 3 }).
 * Nieuwe taal toevoegen: maak een woordenboek zoals brabants.ts en zet hem in LANGUAGES en DICTS.
 */
export type Lang = 'brabants' | 'zeeuws' | 'nl';

export const LANGUAGES: { id: Lang; label: string }[] = [
  { id: 'brabants', label: 'Brabants' },
  { id: 'zeeuws', label: 'Zeeuws-Vlaams' },
  { id: 'nl', label: 'Nederlands' },
];

export const DEFAULT_LANG: Lang = 'brabants';

const DICTS: Record<Lang, Record<string, string>> = { brabants, zeeuws, nl: {} };
const STORAGE_KEY = 'recepkes-taal';

function readLang(): Lang {
  try {
    const v = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (v && v in DICTS) return v as Lang;
  } catch {
    /* geen opslag beschikbaar */
  }
  return DEFAULT_LANG;
}

let current: Lang = readLang();

export function getLang(): Lang {
  return current;
}

/** Taal wijzigen. De pagina herlaadt, zodat alle teksten meteen in de nieuwe taal staan. */
export function setLang(lang: Lang, reload = true) {
  current = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* negeren */
  }
  if (reload && typeof location !== 'undefined') location.reload();
}

export function t(text: string, params?: Record<string, string | number>): string {
  const s = DICTS[current][text] ?? text;
  return params ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : s;
}

/** Enkelvoud of meervoud kiezen: plural(n, '{n} persoon', '{n} personen'). */
export function plural(n: number, one: string, many: string, params?: Record<string, string | number>): string {
  return t(n === 1 ? one : many, { n, ...params });
}

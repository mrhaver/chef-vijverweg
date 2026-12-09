import { Link } from 'lucide-react';
import type { DraftIngredient, RecipeDraft, RecipeImporter } from './types';
import { aiRecipeToDraft, AiImportError, invokeAi } from './aiInvoke';
import { matchExisting } from './matchIngredients';
import { parseIngredientLine } from './parseRecipeText';
import { listIngredients } from '../lib/api';

/**
 * Snelle controle op de telefoon, zodat rare invoer meteen een duidelijke melding geeft.
 * De Edge Function controleert daarna nog eens grondig.
 */
export function cleanUrlInput(raw: string): string {
  let s = raw.trim();
  if (!s) throw new Error('Plak eerst een link.');
  const found = s.match(/https?:\/\/[^\s<>"]+/i);
  if (found && /\s/.test(s)) s = found[0]; // "Bekijk dit recept! https://…"
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    throw new Error('Dit is geen geldige link. Kopieer de link van de pagina en plak hem hier.');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Alleen links die met http:// of https:// beginnen worden ondersteund.');
  if (!/^([a-z0-9-]+\.)+([a-z]{2,}|xn--[a-z0-9-]+)\.?$/i.test(url.hostname)) {
    throw new Error(`"${url.hostname}" is geen geldig websiteadres.`);
  }
  return url.toString();
}

interface Fallback {
  title: string;
  description: string | null;
  servings: number | null;
  prep_minutes: number | null;
  ingredients: string[];
  steps: string[];
  image_url: string | null;
  source: string;
}

/** Receptgegevens van de site zelf (zonder AI) omzetten, voor als de daglimiet bereikt is. */
function fallbackToDraft(f: Fallback): RecipeDraft {
  return {
    title: f.title,
    description: f.description ?? undefined,
    servings: f.servings ?? undefined,
    prep_minutes: f.prep_minutes,
    steps: f.steps,
    source: f.source,
    image_url: f.image_url ?? undefined,
    ingredients: f.ingredients.map(parseIngredientLine).filter((i): i is DraftIngredient => Boolean(i)),
  };
}

export const urlImporter: RecipeImporter = {
  id: 'url',
  label: 'Van link',
  description: 'Plak een link naar een recept op een website of Instagram. De AI haalt het recept op.',
  icon: Link,
  input: 'url',
  async run(input, onProgress) {
    const url = cleanUrlInput(typeof input === 'string' ? input : '');
    onProgress?.(0.1, 'Pagina ophalen…');
    let draft: RecipeDraft;
    let notice: string;
    try {
      const { recipe, quota } = await invokeAi('recipe-from-url', { url }, 'Recept ophalen en lezen…', onProgress);
      draft = aiRecipeToDraft(recipe);
      const left = quota?.url_remaining != null ? ` Je huishouden kan vandaag nog ${quota.url_remaining} link${quota.url_remaining === 1 ? '' : 's'} laten lezen.` : '';
      notice = `Ingelezen door AI. Controleer alles even voor je opslaat.${left}`;
    } catch (e) {
      if (e instanceof AiImportError && e.code === 'limit' && e.body.fallback) {
        draft = fallbackToDraft(e.body.fallback as Fallback);
        notice = `${e.message} Het recept is daarom zonder AI overgenomen van de website. Controleer de ingrediënten even.`;
      } else {
        throw e;
      }
    }
    const known = await listIngredients().catch(() => []);
    draft.ingredients = matchExisting(draft.ingredients, known).map((i, n) => ({ ...i, existing: i.existing || draft.ingredients[n].existing }));
    return { ...draft, source: draft.source ?? url, notice };
  },
};

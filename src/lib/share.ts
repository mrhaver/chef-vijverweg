import type { Recipe } from './types';
import { plural, t } from '../i18n';

/** Tekst voor het delen van een recept (WhatsApp, mail, ...): kort maar met genoeg om trek te krijgen. */
export function shareText(recipe: Recipe): string {
  const lines = [recipe.title];
  if (recipe.description?.trim()) lines.push(recipe.description.trim());
  const facts = [
    recipe.servings ? `👥 ${plural(recipe.servings, '{n} persoon', '{n} personen')}` : '',
    recipe.prep_minutes ? `⏱️ ${t('{n} min', { n: recipe.prep_minutes })}` : '',
  ].filter(Boolean);
  if (facts.length) lines.push(facts.join(' · '));
  const names = (recipe.recipe_ingredients ?? []).map((ri) => ri.ingredient?.name).filter((n): n is string => Boolean(n));
  if (names.length) {
    const shown = names.slice(0, 6).map((n, i) => (i === 0 ? n : n.toLowerCase()));
    const more = names.length - shown.length;
    lines.push(`🛒 ${shown.join(', ')}${more > 0 ? ' ' + t('en nog {n}', { n: more }) : ''}`);
  }
  lines.push('', t('Bekijk het hele recept, met de bereiding en hoeveelheden per aantal personen:'));
  return lines.join('\n');
}

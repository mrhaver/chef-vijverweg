import type { Recipe } from './types';

/** Tekst voor het delen van een recept (WhatsApp, mail, ...): kort maar met genoeg om trek te krijgen. */
export function shareText(recipe: Recipe): string {
  const lines = [recipe.title];
  if (recipe.description?.trim()) lines.push(recipe.description.trim());
  const facts = [
    recipe.servings ? `👥 ${recipe.servings} ${recipe.servings === 1 ? 'persoon' : 'personen'}` : '',
    recipe.prep_minutes ? `⏱️ ${recipe.prep_minutes} min` : '',
  ].filter(Boolean);
  if (facts.length) lines.push(facts.join(' · '));
  const names = (recipe.recipe_ingredients ?? []).map((ri) => ri.ingredient?.name).filter((n): n is string => Boolean(n));
  if (names.length) {
    const shown = names.slice(0, 6).map((n, i) => (i === 0 ? n : n.toLowerCase()));
    lines.push(`🛒 ${shown.join(', ')}${names.length > shown.length ? ` en nog ${names.length - shown.length}` : ''}`);
  }
  lines.push('', 'Bekijk het hele recept, met de bereiding en hoeveelheden per aantal personen:');
  return lines.join('\n');
}

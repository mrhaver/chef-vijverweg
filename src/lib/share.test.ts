import { describe, expect, it } from 'vitest';
import { shareText } from './share';
import { setLang } from '../i18n';
import type { Recipe } from './types';

describe('shareText', () => {
  it('maakt een beschrijvende deeltekst (Nederlands)', () => {
    setLang('nl', false);
    const ing = (name: string) => ({ ingredient: { id: name, name, category: 'Overig', default_unit: null } });
    const r = {
      title: 'Pasta pesto met kip', description: 'Snel en romig.', servings: 4, prep_minutes: 25,
      recipe_ingredients: ['Pasta', 'Kipfilet', 'Pesto', 'Ui', 'Kookroom', 'Tomaat', 'Rucola', 'Pijnboompitten'].map(ing),
    } as unknown as Recipe;
    expect(shareText(r)).toBe(
      'Pasta pesto met kip\nSnel en romig.\n👥 4 personen · ⏱️ 25 min\n🛒 Pasta, kipfilet, pesto, ui, kookroom, tomaat en nog 2\n\n' +
        'Bekijk het hele recept, met de bereiding en hoeveelheden per aantal personen:',
    );
  });
});

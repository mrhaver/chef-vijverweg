import { describe, expect, it } from 'vitest';
import { ingredientKey, matchExisting } from './matchIngredients';

describe('ingredientKey', () => {
  it('maakt meervoud en enkelvoud gelijk', () => {
    for (const [a, b] of [['uien', 'ui'], ['tomaten', 'tomaat'], ['wortels', 'wortel'], ['knoflookteentjes', 'knoflook'], ["paprika's", 'paprika'], ['Kippen', 'kip']]) {
      expect(ingredientKey(a)).toBe(ingredientKey(b));
    }
  });
});

describe('matchExisting', () => {
  it('koppelt aan bestaande ingrediënten en neemt naam/afdeling/eenheid over', () => {
    const known = [{ name: 'Ui', category: 'Groente & fruit', default_unit: 'stuk' }, { name: 'bloem', category: 'Droge waren', default_unit: 'g' }];
    const out = matchExisting([
      { name: 'uien', quantity: 2, unit: '' },
      { name: 'bloem', quantity: 200, unit: 'g' },
      { name: 'rode ui', quantity: 1, unit: '' },
    ], known);
    expect(out[0]).toMatchObject({ name: 'Ui', unit: 'stuk', existing: true, category: 'Groente & fruit' });
    expect(out[1]).toMatchObject({ name: 'bloem', unit: 'g', existing: true });
    expect(out[2].existing).toBeUndefined();
  });
});

describe('hoofdletters', () => {
  it('nieuwe ingrediënten beginnen met een hoofdletter', async () => {
    const { capitalize } = await import('../lib/text');
    expect(capitalize(' kipfilet')).toBe('Kipfilet');
    expect(capitalize('ijsbergsla')).toBe('IJsbergsla');
    expect(matchExisting([{ name: 'pijnboompitten', quantity: 60, unit: 'g' }], [])[0].name).toBe('Pijnboompitten');
  });
});

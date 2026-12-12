import { describe, expect, it } from 'vitest';
import { parseBoodschappen, schoonAiBoodschappen } from '../../supabase/functions/_shared/boodschappen';

describe('parseBoodschappen', () => {
  it('splitst op komma en "en"', () => {
    expect(parseBoodschappen('melk, brood en kaas')).toEqual([
      { name: 'melk', quantity: null, unit: null },
      { name: 'brood', quantity: null, unit: null },
      { name: 'kaas', quantity: null, unit: null },
    ]);
  });

  it('leest getallen en eenheden', () => {
    expect(parseBoodschappen('twee kilo patatten en 6 eieren')).toEqual([
      { name: 'patatten', quantity: 2, unit: 'kg' },
      { name: 'eieren', quantity: 6, unit: null },
    ]);
    expect(parseBoodschappen('500g gehakt')).toEqual([{ name: 'gehakt', quantity: 500, unit: 'g' }]);
    expect(parseBoodschappen('een pak melk')).toEqual([{ name: 'melk', quantity: 1, unit: 'pak' }]);
    expect(parseBoodschappen('anderhalve liter cola')).toEqual([{ name: 'cola', quantity: 1.5, unit: 'l' }]);
    expect(parseBoodschappen('een ons kaas')).toEqual([{ name: 'kaas', quantity: 100, unit: 'g' }]);
    expect(parseBoodschappen('2 blikjes tomaten')).toEqual([{ name: 'tomaten', quantity: 2, unit: 'blik' }]);
  });

  it('laat "een" zonder eenheid weg', () => {
    expect(parseBoodschappen('een komkommer')).toEqual([{ name: 'komkommer', quantity: null, unit: null }]);
  });

  it('haalt "zet ... op de boodschappenlijst" weg', () => {
    expect(parseBoodschappen('Zet melk op de boodschappenlijst.')).toEqual([{ name: 'melk', quantity: null, unit: null }]);
  });

  it('slaat lege stukken over en begrenst', () => {
    expect(parseBoodschappen(' , en ,  ')).toEqual([]);
    expect(parseBoodschappen(Array.from({ length: 40 }, (_, i) => `ding${i}`).join(', ')).length).toBeLessThanOrEqual(20);
  });
});

describe('schoonAiBoodschappen', () => {
  const units = ['', 'g', 'kg', 'stuk'];
  const cats = ['Groente & fruit', 'Zuivel & eieren', 'Overig'];
  const bekend = [{ id: 'i1', name: 'Melk', category: 'Zuivel & eieren' }];
  it('koppelt bekende ingrediënten en houdt geldige eenheden', () => {
    expect(schoonAiBoodschappen([
      { name: 'melk', quantity: 2, unit: 'stuk', category: 'Overig', existing_ingredient: 'Melk' },
      { name: 'appels', quantity: 1.5, unit: 'kg', category: 'Groente & fruit', existing_ingredient: null },
    ], units, cats, bekend)).toEqual([
      { name: 'Melk', quantity: 2, unit: 'stuk', category: 'Zuivel & eieren', ingredient_id: 'i1' },
      { name: 'Appels', quantity: 1.5, unit: 'kg', category: 'Groente & fruit', ingredient_id: null },
    ]);
  });
  it('gooit rommel weg en valt terug op Overig', () => {
    expect(schoonAiBoodschappen([
      { name: '  ', quantity: 1 },
      { name: 'zeep', quantity: -3, unit: 'vat', category: 'Drogisterij' },
      null,
    ], units, cats, bekend)).toEqual([{ name: 'Zeep', quantity: null, unit: null, category: 'Overig', ingredient_id: null }]);
    expect(schoonAiBoodschappen('nee', units, cats, bekend)).toEqual([]);
  });
  it('hooguit 60 regels', () => {
    expect(schoonAiBoodschappen(Array.from({ length: 80 }, (_, i) => ({ name: `ding ${i}` })), units, cats, [])).toHaveLength(60);
  });
});

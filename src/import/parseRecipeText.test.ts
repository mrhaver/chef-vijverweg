import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { parseIngredientLine, parseRecipeText } from './parseRecipeText';

describe('parseIngredientLine', () => {
  it('splitst hoeveelheid, eenheid, naam en opmerking', () => {
    expect(parseIngredientLine('200 gram bloem, gezeefd')).toEqual({ name: 'Bloem', quantity: 200, unit: 'g', note: 'gezeefd' });
    expect(parseIngredientLine('2 eetlepels olijfolie')).toEqual({ name: 'Olijfolie', quantity: 2, unit: 'el', note: null });
    expect(parseIngredientLine('• 1 ui (fijngesneden)')).toEqual({ name: 'Ui', quantity: 1, unit: null, note: 'fijngesneden' });
    expect(parseIngredientLine('3 tenen knoflook')).toEqual({ name: 'Knoflook', quantity: 3, unit: 'teen', note: null });
    expect(parseIngredientLine('500g kipfilet')).toEqual({ name: 'Kipfilet', quantity: 500, unit: 'g', note: null });
  });
  it('leest breuken, bereiken en fouten van tekstherkenning', () => {
    expect(parseIngredientLine('½ tl zout')?.quantity).toBe(0.5);
    expect(parseIngredientLine('1½ dl melk')?.quantity).toBe(1.5);
    expect(parseIngredientLine('l/2 bos peterselie')).toMatchObject({ quantity: 0.5, unit: 'bos', name: 'Peterselie' });
    expect(parseIngredientLine('2-3 rode pepers')).toMatchObject({ quantity: 2, name: 'Rode pepers' });
    expect(parseIngredientLine('1 blik tomatenblokjes van 400 g')).toMatchObject({ quantity: 1, unit: 'blik', name: 'Tomatenblokjes van 400 g' });
  });
  it('zonder hoeveelheid', () => {
    expect(parseIngredientLine('- peper en zout')).toEqual({ name: 'Peper en zout', quantity: null, unit: null, note: null });
  });
});

describe('parseRecipeText', () => {
  it('herkent kopjes, personen, tijd en stappen', () => {
    const text = `Romige pompoensoep
Voor 4 personen | 35 minuten

Ingrediënten
1 kg pompoen, in blokjes
1 ui
2 tenen knoflook
1 l groentebouillon
200 ml kookroom

Bereiding
1. Fruit de ui en knoflook in een pan met
een scheutje olie.
2. Voeg de pompoen en bouillon toe en laat 20
minuten zachtjes koken.
3. Pureer de soep en roer de kookroom erdoor.`;
    const r = parseRecipeText(text);
    expect(r.title).toBe('Romige pompoensoep');
    expect(r.servings).toBe(4);
    expect(r.prep_minutes).toBe(35);
    expect(r.ingredients.map((i) => i.name)).toEqual(['Pompoen', 'Ui', 'Knoflook', 'Groentebouillon', 'Kookroom']);
    expect(r.ingredients[0]).toMatchObject({ quantity: 1, unit: 'kg', note: 'in blokjes' });
    expect(r.steps).toEqual([
      'Fruit de ui en knoflook in een pan met een scheutje olie.',
      'Voeg de pompoen en bouillon toe en laat 20 minuten zachtjes koken.',
      'Pureer de soep en roer de kookroom erdoor.',
    ]);
  });

  it('raadt zonder kopjes wat ingrediënt en wat stap is', () => {
    const text = `Pannenkoeken
250 g bloem
2 eieren
500 ml melk
snufje zout
Meng de bloem met het zout. Maak een kuiltje en
breek de eieren erin.
Voeg al roerend de melk toe tot een glad beslag.`;
    const r = parseRecipeText(text);
    expect(r.title).toBe('Pannenkoeken');
    expect(r.ingredients.map((i) => i.name)).toEqual(['Bloem', 'Eieren', 'Melk', 'Zout']);
    expect(r.ingredients[3]).toMatchObject({ unit: 'snufje', quantity: null });
    expect(r.steps.length).toBe(2);
    expect(r.steps[0]).toBe('Meng de bloem met het zout. Maak een kuiltje en breek de eieren erin.');
  });

  it('herkent stapnummer dat als "3," is gelezen', () => {
    const r = parseRecipeText('Test\nBereiding\n2. Snipper de uien.\n3, Doe het vlees terug in de pan.');
    expect(r.steps).toEqual(['Snipper de uien.', 'Doe het vlees terug in de pan.']);
    const r2 = parseRecipeText('Test\nBereiding\n1. Breng aan de kook met\n1,5 liter water.');
    expect(r2.steps).toEqual(['Breng aan de kook met 1,5 liter water.']);
  });

  it('plakt afgebroken woorden aan elkaar', () => {
    const r = parseRecipeText('Test\nBereiding\nVerwarm de oven voor en bak de groen-\nten 20 minuten.');
    expect(r.steps[0]).toBe('Verwarm de oven voor en bak de groenten 20 minuten.');
  });
});

describe('Instagram-screenshot (echte tekstherkenning)', () => {
  const r = parseRecipeText(readFileSync(__dirname + '/fixtures/instagram-gnocchi.txt', 'utf8'));

  it('haalt schermteksten en gebruikersnaam uit de titel', () => {
    expect(r.title).toBe('De krokante gnocchi met een paprika-tomaat roomsaus');
    expect(r.description).toMatch(/^Jullie waren super enthousiast/);
    expect(r.servings).toBe(4);
    expect(r.prep_minutes).toBeNull();
  });

  it('leest alle ingrediënten ondanks emoji-opsommingstekens', () => {
    expect(r.ingredients.map((i) => [i.quantity, i.unit, i.name])).toEqual([
      [800, 'g', 'Verse gnocchi'],
      [2, null, "Zoete puntpaprika's"],
      [500, 'g', 'Cherry tomaten'],
      [2, null, 'Rode uien'],
      [3, 'teen', 'Knoflook'],
      [null, 'handvol', 'Verse basilicum'],
      [250, 'ml', 'Kookzuivel'],
      [600, 'g', 'Kipfiletreepjes'],
      [5, null, 'Zongedroogde tomaten'],
      [null, null, 'Parmezaanse kaas'],
      [6, 'el', 'Olijfolie'],
      [null, null, 'Peper en zout'],
    ]);
  });

  it('houdt genummerde stappen bij elkaar', () => {
    expect(r.steps).toHaveLength(4);
    expect(r.steps[0]).toMatch(/^Verwarm de oven voor op 200 graden\. Snijd .* Zet dit 15-20 minuten op 200 graden in de oven\.$/);
    expect(r.steps[3]).toMatch(/Eet smakelijk!$/);
  });
});

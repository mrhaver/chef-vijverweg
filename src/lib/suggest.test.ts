import { describe, expect, it } from 'vitest';
import { afstand, matchItem, type KnownItem } from './suggest';

const CATS = ['Groente & fruit', 'Vlees & vis', 'Zuivel & eieren', 'Droge waren', 'Overig'];
const known: KnownItem[] = [
  { id: 'a', name: 'Aardappel', category: 'Groente & fruit' },
  { id: 's', name: 'Spinazie', category: 'Groente & fruit' },
  { id: 'k', name: 'Kipfilet', category: 'Vlees & vis' },
  { id: 'u', name: 'Ui', category: 'Groente & fruit' },
  { id: null, name: 'Wc-papier', category: 'Huishouden' },
];

describe('matchItem', () => {
  it('koppelt meteen bij dezelfde naam, meervoud of verkleinwoord', () => {
    expect(matchItem('aardappels', known, CATS)).toEqual({ kind: 'exact', item: known[0] });
    expect(matchItem('AARDAPEL', known, CATS)).toEqual({ kind: 'exact', item: known[0] });
    expect(matchItem('uien', known, CATS)).toEqual({ kind: 'exact', item: known[3] });
    expect(matchItem('wc-papier', known, CATS)).toEqual({ kind: 'exact', item: known[4] });
  });
  it('vraagt "bedoel je" bij een typfout of een extra woord', () => {
    expect(matchItem('spinazi', known, CATS)).toEqual({ kind: 'near', item: known[1] });
    expect(matchItem('kipfillet', known, CATS)).toEqual({ kind: 'exact', item: known[2] }); // dubbele letters tellen niet
    expect(matchItem('kipfilt', known, CATS)).toEqual({ kind: 'near', item: known[2] });
    expect(matchItem('verse spinazie', known, CATS)).toEqual({ kind: 'near', item: known[1] });
    expect(matchItem('verse spinazi', known, CATS)).toEqual({ kind: 'near', item: known[1] });
    expect(matchItem('grote uien', known, CATS)).toEqual({ kind: 'near', item: known[3] });
  });
  it('korte woorden niet fuzzy: "uit" is geen "ui"', () => {
    expect(matchItem('ei', known, CATS)).toEqual({ kind: 'none', category: 'Zuivel & eieren' });
  });
  it('anders een geraden afdeling', () => {
    expect(matchItem('rundergehakt', known, CATS)).toEqual({ kind: 'none', category: 'Vlees & vis' });
    expect(matchItem('flux capacitor', known, CATS)).toEqual({ kind: 'none', category: null });
  });
});

describe('afstand', () => {
  it('telt bewerkingen', () => {
    expect(afstand('spinazie', 'spinazi')).toBe(1);
    expect(afstand('kat', 'kast')).toBe(1);
    expect(afstand('abcdef', 'uvwxyz', 2)).toBe(3);
  });
});

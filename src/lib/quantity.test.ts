import { describe, expect, it } from 'vitest';
import { formatQuantity, parseQuantity, scaleQuantity } from './quantity';

describe('parseQuantity', () => {
  it('leest gewone getallen en komma', () => {
    expect(parseQuantity('250')).toBe(250);
    expect(parseQuantity('1,5')).toBe(1.5);
  });
  it('leest breuken', () => {
    expect(parseQuantity('1/2')).toBe(0.5);
    expect(parseQuantity('1 1/2')).toBe(1.5);
    expect(parseQuantity('½')).toBe(0.5);
    expect(parseQuantity('2½')).toBe(2.5);
  });
  it('geeft null bij leeg of onzin', () => {
    expect(parseQuantity('')).toBeNull();
    expect(parseQuantity('wat')).toBeNull();
    expect(parseQuantity('1/0')).toBeNull();
  });
});

describe('scaleQuantity', () => {
  it('rekent porties om', () => {
    expect(scaleQuantity(200, 4, 2)).toBe(100);
    expect(scaleQuantity(1, 4, 6)).toBe(1.5);
    expect(scaleQuantity(null, 4, 2)).toBeNull();
  });
});

describe('formatQuantity', () => {
  it('toont mooie breuken', () => {
    expect(formatQuantity(1.5)).toBe('1½');
    expect(formatQuantity(0.25)).toBe('¼');
    expect(formatQuantity(1 / 3)).toBe('⅓');
    expect(formatQuantity(3)).toBe('3');
  });
  it('rondt grotere getallen af', () => {
    expect(formatQuantity(12.345)).toBe('12,3');
    expect(formatQuantity(133.33)).toBe('133');
  });
});

import { standardUnit } from './api';
describe('standardUnit', () => {
  it('herkent standaard eenheden, ook voluit geschreven', () => {
    expect(standardUnit('g')).toBe('g');
    expect(standardUnit('gram')).toBe('g');
    expect(standardUnit('Eetlepels')).toBe('el');
    expect(standardUnit('tenen')).toBe('teen');
    expect(standardUnit('pond')).toBeNull();
    expect(standardUnit('')).toBeNull();
  });
});

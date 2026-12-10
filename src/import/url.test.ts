import { describe, expect, it } from 'vitest';
import { cleanUrlInput } from './url';
import { setLang } from '../i18n';

setLang('nl', false);

describe('cleanUrlInput', () => {
  it('accepteert gewone links en vult https aan', () => {
    expect(cleanUrlInput('www.leukerecepten.nl/pasta')).toBe('https://www.leukerecepten.nl/pasta');
    expect(cleanUrlInput(' https://www.instagram.com/p/DAbc123/?igsh=x ')).toBe('https://www.instagram.com/p/DAbc123/?igsh=x');
  });
  it('haalt de link uit gedeelde tekst', () => {
    expect(cleanUrlInput('Bekijk dit recept! https://www.ah.nl/allerhande/recept/R-R123/pasta')).toBe('https://www.ah.nl/allerhande/recept/R-R123/pasta');
  });
  it('geeft een duidelijke melding bij rare invoer', () => {
    expect(() => cleanUrlInput('')).toThrow('Plak eerst een link');
    expect(() => cleanUrlInput('hallo')).toThrow('geen geldig websiteadres');
    expect(() => cleanUrlInput('ftp://x.nl')).toThrow('http');
    expect(() => cleanUrlInput('javascript:alert(1)')).toThrow('http');
    expect(() => cleanUrlInput('recept met spaties')).toThrow();
  });
});

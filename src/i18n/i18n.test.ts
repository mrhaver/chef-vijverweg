import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { brabants } from './brabants';
import { zeeuws } from './zeeuws';
import { extractKeys } from './keys';
import { plural, setLang, t } from './index';

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === 'i18n' ? [] : sourceFiles(p);
    return /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [p] : [];
  });
}

const used = new Set(sourceFiles(join(__dirname, '..')).flatMap((f) => extractKeys(readFileSync(f, 'utf8'))));
const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('vertalingen', () => {
  it('vindt teksten in de code', () => {
    expect(used.size).toBeGreaterThan(100);
  });

  it('elke tekst uit de app staat in het Brabantse woordenboek', () => {
    const missing = [...used].filter((k) => !(k in brabants));
    expect(missing).toEqual([]);
  });

  it('vertalingen gebruiken dezelfde variabelen', () => {
    const wrong = [...Object.entries(brabants), ...Object.entries(zeeuws)].filter(([k, v]) => vars(k).join() !== vars(v).join());
    expect(wrong).toEqual([]);
  });

  it('Zeeuws-Vlaams heeft precies dezelfde teksten als Brabants', () => {
    expect(Object.keys(brabants).filter((k) => !(k in zeeuws))).toEqual([]);
    expect(Object.keys(zeeuws).filter((k) => !(k in brabants))).toEqual([]);
  });

  it('geen vertalingen die nergens meer gebruikt worden', () => {
    expect(Object.keys(brabants).filter((k) => !used.has(k))).toEqual([]);
  });

  it('Brabants is standaard, Nederlands te kiezen', () => {
    expect(t('Recepten')).toBe('Recepkes');
    expect(plural(1, '{n} persoon', '{n} personen')).toBe('1 persoon');
    setLang('nl', false);
    expect(t('Recepten')).toBe('Recepten');
    expect(t('Week {n}', { n: 7 })).toBe('Week 7');
    setLang('zeeuws', false);
    expect(t('Boodschappen')).toBe('Commissies');
    setLang('brabants', false);
  });
});

import { describe, expect, it } from 'vitest';
import { raadCategorie } from '../../supabase/functions/_shared/categorie';

const CATS = ['Groente & fruit', 'Vlees & vis', 'Zuivel & eieren', 'Brood & bakkerij', 'Droge waren', 'Kruiden & specerijen',
  'Conserven & sauzen', 'Diepvries', 'Dranken', 'Overig'];

describe('raadCategorie', () => {
  it.each([
    ['aardappels', 'Groente & fruit'],
    ['Spruitjes', 'Groente & fruit'],
    ['zoete aardappel', 'Groente & fruit'],
    ['rundergehakt', 'Vlees & vis'],
    ['volkorenbrood', 'Brood & bakkerij'],
    ['broodjes', 'Brood & bakkerij'],
    ['eieren', 'Zuivel & eieren'],
    ['zure room', 'Zuivel & eieren'],
    ['pindakaas', 'Droge waren'],
    ['kokosmelk', 'Conserven & sauzen'],
    ['bloemkool', 'Groente & fruit'],
    ['tomatensaus', 'Conserven & sauzen'],
    ['sinaasappelsap', 'Dranken'],
    ['verse spinazie', 'Groente & fruit'],
    ['diepvriesspinazie', 'Groente & fruit'],
    ['Bitterballen', 'Diepvries'],
    ['uitjes', 'Groente & fruit'],
    ['saus', 'Conserven & sauzen'],
    ['kaas', 'Zuivel & eieren'],
  ])('%s → %s', (name, cat) => {
    expect(raadCategorie(name, CATS)).toBe(cat);
  });
  it('geeft null als het niet bekend is of de afdeling niet bestaat', () => {
    expect(raadCategorie('flux capacitor', CATS)).toBeNull();
    expect(raadCategorie('melk', ['Groente & fruit', 'Overig'])).toBeNull();
  });
  it('niet-eten naar Huishouden of Drogisterij als die bestaat', () => {
    expect(raadCategorie('wc-papier', CATS)).toBeNull();
    expect(raadCategorie('wc-papier', [...CATS, 'Drogisterij'])).toBe('Drogisterij');
    expect(raadCategorie('afwasmiddel', [...CATS, 'huishouden'])).toBe('huishouden');
  });
});

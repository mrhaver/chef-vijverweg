import { describe, expect, it } from 'vitest';
import { pexelsFotos, plaatjePrompt } from '../../supabase/functions/_shared/plaatjes';

const foto = (id: number, host = 'https://images.pexels.com') => ({
  id,
  url: `https://www.pexels.com/photo/${id}/`,
  photographer: `Fotograaf ${id}`,
  photographer_url: `https://www.pexels.com/@f${id}`,
  alt: 'Bord pasta',
  src: { landscape: `${host}/photos/${id}/l.jpeg`, medium: `${host}/photos/${id}/m.jpeg` },
});

describe('pexelsFotos', () => {
  it('neemt hooguit 3 foto\'s met fotograaf en link', () => {
    const list = pexelsFotos({ photos: [foto(1), foto(2), foto(3), foto(4)] });
    expect(list).toHaveLength(3);
    expect(list[0]).toEqual({
      url: 'https://images.pexels.com/photos/1/l.jpeg',
      thumb: 'https://images.pexels.com/photos/1/m.jpeg',
      photographer: 'Fotograaf 1',
      photographer_url: 'https://www.pexels.com/@f1',
      link: 'https://www.pexels.com/photo/1/',
      alt: 'Bord pasta',
    });
  });
  it('slaat adressen buiten Pexels over', () => {
    expect(pexelsFotos({ photos: [foto(1, 'https://evil.example'), foto(2)] }).map((f) => f.photographer)).toEqual(['Fotograaf 2']);
  });
  it('kan tegen een raar antwoord', () => {
    expect(pexelsFotos(null)).toEqual([]);
    expect(pexelsFotos({ photos: 'nee' })).toEqual([]);
    expect(pexelsFotos({ photos: [null, {}] })).toEqual([]);
  });
});

describe('plaatjePrompt', () => {
  it('maakt een opdracht met gerecht en details, zonder regeleinden', () => {
    const p = plaatjePrompt('Stamppot\nboerenkool', 'with smoked sausage');
    expect(p).toContain('"Stamppot boerenkool"');
    expect(p).toContain('Details: with smoked sausage.');
    expect(p).toContain('No text');
  });
  it('werkt zonder beschrijving en kapt lange tekst af', () => {
    const p = plaatjePrompt('x'.repeat(500), null);
    expect(p).not.toContain('Details');
    expect(p).toContain(`"${'x'.repeat(120)}"`);
  });
});

import { describe, expect, it } from 'vitest';
import { instagramAfbeelding, pexelsFotos, plaatjePrompt, siteAfbeelding } from '../../supabase/functions/_shared/plaatjes';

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

describe('siteAfbeelding', () => {
  const base = 'https://www.ah.nl/allerhande/recept/R-1/stoofvlees';
  it('neemt de schema.org-foto, ook als object of lijst', () => {
    expect(siteAfbeelding('', [{ '@type': 'ImageObject', url: 'https://x.nl/a.jpg' }], base)).toBe('https://x.nl/a.jpg');
    expect(siteAfbeelding('', { contentUrl: '/b.jpg' }, base)).toBe('https://www.ah.nl/b.jpg');
  });
  it('valt terug op Open Graph en Twitter, in elke attribuutvolgorde', () => {
    expect(siteAfbeelding('<meta content="https://x.nl/og.jpg?a=1&amp;b=2" property="og:image">', null, base)).toBe('https://x.nl/og.jpg?a=1&b=2');
    expect(siteAfbeelding('<meta name="twitter:image" content="//cdn.x.nl/t.jpg">', null, base)).toBe('https://cdn.x.nl/t.jpg');
    expect(siteAfbeelding('<link rel="image_src" href="/img/r.jpg">', null, base)).toBe('https://www.ah.nl/img/r.jpg');
  });
  it('slaat data-links over en geeft null zonder foto', () => {
    expect(siteAfbeelding('<meta property="og:image" content="data:image/png;base64,xx">', 'data:image/gif;base64,yy', base)).toBeNull();
    expect(siteAfbeelding('<p>niks</p>', null, base)).toBeNull();
  });
});

describe('instagramAfbeelding', () => {
  it('haalt foto en maker uit de embed-pagina', () => {
    const html = '<a class="CaptionUsername" href="/x">kookmetkim</a><img class="EmbeddedMediaImage" alt="" src="https://scontent-ams2-1.cdninstagram.com/v/t51/123.jpg?stp=a&amp;oh=b" srcset="x">';
    expect(instagramAfbeelding(html)).toEqual({ url: 'https://scontent-ams2-1.cdninstagram.com/v/t51/123.jpg?stp=a&oh=b', user: 'kookmetkim' });
  });
  it('accepteert alleen plaatjes van Instagram zelf', () => {
    expect(instagramAfbeelding('<img class="EmbeddedMediaImage" src="https://evil.example/a.jpg">')).toBeNull();
    expect(instagramAfbeelding('<div>geen foto</div>')).toBeNull();
  });
});

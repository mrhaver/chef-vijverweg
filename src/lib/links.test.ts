import { describe, expect, it } from 'vitest';
import { ownLinkRoute } from './links';

describe('ownLinkRoute', () => {
  it('herkent deellinks', () => {
    expect(ownLinkRoute('Kijk! https://app.recepkes.nl/recept/?t=abc123')).toBe('/gedeeld/abc123');
    expect(ownLinkRoute('https://beta-app.recepkes.nl/#/gedeeld/x-y')).toBe('/gedeeld/x-y');
  });
  it('herkent uitnodigingen', () => {
    expect(ownLinkRoute('https://app.recepkes.nl/uitnodiging/?code=3FA9C21B')).toBe('/meedoen/3FA9C21B');
  });
  it('laat andere links met rust', () => {
    expect(ownLinkRoute('https://www.ah.nl/allerhande/recept/?t=1')).toBeNull();
    expect(ownLinkRoute('https://app.recepkes.nl/')).toBeNull();
    expect(ownLinkRoute('geen link')).toBeNull();
  });
});

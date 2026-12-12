import { describe, expect, it } from 'vitest';
import { abonnementStand, controleerHandtekening, formBody, planVanLookup, stripeHandtekening, veiligeTerugUrl } from '../../supabase/functions/_shared/stripe';

describe('formBody', () => {
  it('codeert geneste objecten en lijsten zoals Stripe wil', () => {
    expect(formBody({ mode: 'subscription', line_items: [{ price: 'price_1', quantity: 1 }], metadata: { household_id: 'h 1' }, x: undefined }))
      .toBe('mode=subscription&line_items%5B0%5D%5Bprice%5D=price_1&line_items%5B0%5D%5Bquantity%5D=1&metadata%5Bhousehold_id%5D=h%201');
  });
});

describe('controleerHandtekening', () => {
  const secret = 'whsec_test';
  const payload = '{"id":"evt_1"}';
  it('accepteert een geldige, verse handtekening', async () => {
    const t = 1_700_000_000;
    const sig = await stripeHandtekening(payload, t, secret);
    expect(await controleerHandtekening(payload, `t=${t},v1=${sig}`, secret, 300, t + 10)).toBe(true);
  });
  it('weigert een verkeerde, oude of ontbrekende handtekening', async () => {
    const t = 1_700_000_000;
    const sig = await stripeHandtekening(payload, t, secret);
    expect(await controleerHandtekening(payload + ' ', `t=${t},v1=${sig}`, secret, 300, t)).toBe(false);
    expect(await controleerHandtekening(payload, `t=${t},v1=${sig}`, 'whsec_ander', 300, t)).toBe(false);
    expect(await controleerHandtekening(payload, `t=${t},v1=${sig}`, secret, 300, t + 301)).toBe(false);
    expect(await controleerHandtekening(payload, null, secret)).toBe(false);
  });
});

describe('abonnementStand', () => {
  const sub = (status: string, lookup = 'recepkes_chef_maand') => ({
    id: 'sub_1', status, current_period_end: 1_800_000_000, metadata: {}, items: { data: [{ price: { lookup_key: lookup } }] },
  });
  it('actief abonnement geeft het plan en de einddatum', () => {
    expect(abonnementStand(sub('active'))).toEqual({ plan: 'chef', status: 'active', until: new Date(1_800_000_000_000).toISOString(), subscriptionId: 'sub_1' });
    expect(abonnementStand(sub('past_due', 'recepkes_hulpkok_maand')).plan).toBe('hulpkok');
  });
  it('opgezegd of mislukt = terug naar Afwasser', () => {
    expect(abonnementStand(sub('canceled'))).toEqual({ plan: 'afwasser', status: 'canceled', until: null, subscriptionId: null });
    expect(abonnementStand(sub('unpaid')).plan).toBe('afwasser');
    expect(abonnementStand(sub('active', 'iets_anders')).plan).toBe('afwasser');
  });
  it('kent de lookup-keys', () => {
    expect(planVanLookup('recepkes_hulpkok_maand')).toBe('hulpkok');
    expect(planVanLookup('x')).toBeNull();
  });
});

describe('veiligeTerugUrl', () => {
  it('alleen onze eigen app of localhost', () => {
    expect(veiligeTerugUrl('https://app.recepkes.nl/?x=1#/meer')).toBe('https://app.recepkes.nl/');
    expect(veiligeTerugUrl('https://beta-app.recepkes.nl/')).toBe('https://beta-app.recepkes.nl/');
    expect(veiligeTerugUrl('http://localhost:4173/chef-vijverweg/')).toBe('http://localhost:4173/chef-vijverweg/');
    expect(veiligeTerugUrl('https://evil.example/')).toBeNull();
    expect(veiligeTerugUrl('http://app.recepkes.nl/')).toBeNull();
    expect(veiligeTerugUrl(42)).toBeNull();
  });
});

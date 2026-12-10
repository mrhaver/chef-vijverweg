import { describe, expect, it } from 'vitest';
import { melding, vertaalAntwoord } from '../../supabase/functions/_shared/taal';

describe('meldingen van de Edge Functions', () => {
  it('blijven Nederlands als de app om Nederlands vraagt', () => {
    expect(melding('Vul een link in.', 'nl')).toBe('Vul een link in.');
  });
  it('worden Brabants, ook met getallen erin', () => {
    expect(melding('Vul een link in.', 'brabants')).toBe('Vul efkes een link in.');
    expect(melding("Je hebt vandaag al 5 AI-foto's gebruikt (limiet 5).", 'brabants'))
      .toBe("Ge hebt vandaag al 5 AI-foto's gebruikt (limiet 5). Morgen kan het weer!");
    expect(melding('"foo" is geen geldig websiteadres.', 'brabants')).toBe('"foo" is gin goei websiteadres.');
  });
  it('laten onbekende teksten ongemoeid', () => {
    expect(melding('Iets heel anders', 'brabants')).toBe('Iets heel anders');
  });
  it('vertalen alleen het error-veld en houden de rest', async () => {
    const res = new Response(JSON.stringify({ error: 'Niet ingelogd', code: 'x' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    const out = await vertaalAntwoord(res, 'brabants');
    expect(out.status).toBe(401);
    expect(await out.json()).toEqual({ error: 'Ge zijt nie ingelogd', code: 'x' });
  });
});

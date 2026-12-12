// Stripe zonder SDK: formulier-codering, handtekening van webhooks controleren en de stand van een abonnement.
// Geen Deno-specifieke code, zodat de tests (vitest) dit bestand ook kunnen laden.

/** Vaste API-versie, zodat de vorm van de antwoorden en webhooks niet ineens verandert. */
export const STRIPE_VERSION = '2024-06-20';

/** Abonnementen die je kunt kopen, met de vaste lookup_key van hun maandprijs in Stripe. */
export const BETAALDE_PLANNEN: Record<string, string> = {
  hulpkok: 'recepkes_hulpkok_maand',
  chef: 'recepkes_chef_maand',
};

export function planVanLookup(key: unknown): string | null {
  return Object.entries(BETAALDE_PLANNEN).find(([, k]) => k === key)?.[0] ?? null;
}

type FormValue = string | number | boolean | null | undefined | FormValue[] | { [k: string]: FormValue };

/** Zet een object om naar Stripe's formulierformaat: a[b][0][c]=waarde. */
export function formBody(obj: Record<string, FormValue>): string {
  const parts: string[] = [];
  const walk = (value: FormValue, key: string) => {
    if (value === undefined || value === null) return;
    if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${key}[${i}]`));
    else if (typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(v, `${key}[${k}]`);
    else parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  };
  for (const [k, v] of Object.entries(obj)) walk(v, k);
  return parts.join('&');
}

/** Een Stripe-API-aanroep. Gooit een fout met Stripe's eigen melding als het misgaat. */
export async function stripeApi<T = Record<string, unknown>>(
  key: string,
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  params: Record<string, FormValue> = {},
): Promise<T> {
  const body = formBody(params);
  const url = `https://api.stripe.com/v1/${path}${method === 'GET' && body ? `?${body}` : ''}`;
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${key}`, 'Stripe-Version': STRIPE_VERSION, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: method === 'GET' ? undefined : body,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Stripe ${res.status}: ${json?.error?.message ?? 'onbekende fout'}`);
  return json as T;
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Rekent de handtekening uit zoals Stripe dat doet (HMAC-SHA256 over "tijd.inhoud"). */
export async function stripeHandtekening(payload: string, timestamp: number, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(`${timestamp}.${payload}`)));
}

/** Klopt de Stripe-Signature-header bij deze inhoud, en is hij niet te oud (standaard 5 minuten)? */
export async function controleerHandtekening(
  payload: string, header: string | null, secret: string, toleranceSec = 300, now = Date.now() / 1000,
): Promise<boolean> {
  if (!header || !secret) return false;
  const items = header.split(',').map((p) => p.trim().split('='));
  const t = Number(items.find(([k]) => k === 't')?.[1]);
  const sigs = items.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!Number.isFinite(t) || !sigs.length || Math.abs(now - t) > toleranceSec) return false;
  const expected = await stripeHandtekening(payload, t, secret);
  // Tijdconstante vergelijking
  return sigs.some((s) => s.length === expected.length && [...s].reduce((d, c, i) => d | (c.charCodeAt(0) ^ expected.charCodeAt(i)), 0) === 0);
}

export interface AbonnementStand {
  plan: string;
  status: string;
  until: string | null;
  subscriptionId: string | null;
}

const ACTIEF = ['active', 'trialing', 'past_due'];

/** Welk abonnement hoort bij deze Stripe-subscription? Niet (meer) actief = terug naar Afwasser. */
export function abonnementStand(sub: Record<string, unknown>): AbonnementStand {
  const status = String(sub.status ?? '');
  const item = ((sub.items as { data?: Record<string, unknown>[] })?.data ?? [])[0] ?? {};
  const price = (item.price ?? {}) as Record<string, unknown>;
  const plan = planVanLookup(price.lookup_key) ?? planVanLookup(BETAALDE_PLANNEN[String((sub.metadata as Record<string, unknown>)?.plan)]);
  const end = Number(sub.current_period_end ?? item.current_period_end);
  const until = Number.isFinite(end) && end > 0 ? new Date(end * 1000).toISOString() : null;
  if (ACTIEF.includes(status) && plan) return { plan, status, until, subscriptionId: String(sub.id) };
  const gone = ['canceled', 'incomplete_expired'].includes(status);
  return { plan: 'afwasser', status, until: null, subscriptionId: gone ? null : String(sub.id ?? '') || null };
}

export const isActief = (status: string | null | undefined) => ACTIEF.includes(String(status));

/** Alleen terugsturen naar onze eigen app (of localhost bij het testen). */
export function veiligeTerugUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  try {
    const u = new URL(url);
    const ok = (u.protocol === 'https:' && ['app.recepkes.nl', 'beta-app.recepkes.nl'].includes(u.hostname))
      || (u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname));
    return ok ? `${u.origin}${u.pathname}` : null;
  } catch {
    return null;
  }
}

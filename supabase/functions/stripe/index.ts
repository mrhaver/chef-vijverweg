// Supabase Edge Function: betalen met Stripe.
//   { action: 'status' }                        → { enabled } (staat betalen aan?)
//   { action: 'checkout', plan, return_url }    → { url } naar Stripe Checkout (maandabonnement)
//   { action: 'portal', return_url }            → { url } naar Stripe's klantportaal (wijzigen, opzeggen, facturen)
// Werkt pas als STRIPE_SECRET_KEY en STRIPE_WEBHOOK_SECRET zijn ingesteld (zie supabase/stripe-instellen.sh).
// Prijzen en het klantportaal maakt deze functie zelf aan in Stripe; alleen de API-sleutel is nodig.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { taalVan, vertaalAntwoord } from '../_shared/taal.ts';
import { BETAALDE_PLANNEN, isActief, stripeApi, veiligeTerugUrl } from '../_shared/stripe.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

type Price = { id: string; unit_amount: number; product: string; lookup_key: string };

/** De maandprijs voor dit abonnement; maakt hem aan (of een nieuwe als het bedrag is veranderd). */
async function prijs(key: string, plan: { id: string; name: string; price_cents: number }): Promise<Price> {
  const lookup = BETAALDE_PLANNEN[plan.id];
  const found = await stripeApi<{ data: Price[] }>(key, 'GET', 'prices', { lookup_keys: [lookup], active: true, limit: 1 });
  const current = found.data[0];
  if (current && current.unit_amount === plan.price_cents) return current;
  return await stripeApi<Price>(key, 'POST', 'prices', {
    currency: 'eur',
    unit_amount: plan.price_cents,
    recurring: { interval: 'month' },
    lookup_key: lookup,
    transfer_lookup_key: true,
    ...(current ? { product: current.product } : { product_data: { name: `Recepkes ${plan.name}` } }),
    metadata: { plan: plan.id },
  });
}

/** Klantportaal-instellingen van Recepkes: wisselen tussen Hulpkok en Chef-kok, opzeggen, betaalmethode, facturen. */
async function portaalInstellingen(key: string, prices: Price[]): Promise<string> {
  const settings = {
    business_profile: { headline: 'Recepkes: je abonnement' },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: 'at_period_end' },
      subscription_update: {
        enabled: true,
        default_allowed_updates: ['price'],
        proration_behavior: 'create_prorations',
        products: prices.map((p) => ({ product: p.product, prices: [p.id] })),
      },
    },
    metadata: { app: 'recepkes' },
  };
  const list = await stripeApi<{ data: { id: string; metadata: Record<string, string> }[] }>(key, 'GET', 'billing_portal/configurations', { active: true, limit: 100 });
  const mine = list.data.find((c) => c.metadata?.app === 'recepkes');
  const saved = await stripeApi<{ id: string }>(key, 'POST', mine ? `billing_portal/configurations/${mine.id}` : 'billing_portal/configurations', settings);
  return saved.id;
}

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Alleen POST' }, 405);

  const key = Deno.env.get('STRIPE_SECRET_KEY');
  const enabled = Boolean(key && Deno.env.get('STRIPE_WEBHOOK_SECRET'));
  const body = await req.json().catch(() => ({}));
  if (body?.action === 'status') return json({ enabled });
  if (!enabled || !key) return json({ error: 'Betalen is nog niet ingesteld.', code: 'not_configured' }, 503);

  const url = Deno.env.get('SUPABASE_URL')!;
  const authHeader = req.headers.get('Authorization') ?? '';
  const userDb = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authHeader } } });
  const { data: { user } } = await userDb.auth.getUser(authHeader.replace(/^Bearer\s+/i, ''));
  if (!user) return json({ error: 'Niet ingelogd' }, 401);
  const { data: member } = await userDb.from('household_members').select('household_id').eq('user_id', user.id).maybeSingle();
  if (!member) return json({ error: 'Je hoort nog niet bij een huishouden' }, 403);

  const returnUrl = veiligeTerugUrl(body?.return_url);
  if (!returnUrl) return json({ error: 'Ongeldige aanvraag' }, 400);
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: household } = await admin.from('households')
    .select('id,name,stripe_customer_id,stripe_subscription_id,stripe_status').eq('id', member.household_id).single();
  const { data: plans } = await admin.from('plans').select('id,name,price_cents').in('id', Object.keys(BETAALDE_PLANNEN));

  try {
    const prices = await Promise.all((plans ?? []).map((p) => prijs(key, p)));
    const portal = async () => {
      const configuration = await portaalInstellingen(key, prices);
      const s = await stripeApi<{ url: string }>(key, 'POST', 'billing_portal/sessions', {
        customer: household.stripe_customer_id, return_url: `${returnUrl}#/abonnement`, configuration, locale: 'nl',
      });
      return json({ url: s.url });
    };

    if (body?.action === 'portal') {
      if (!household.stripe_customer_id) return json({ error: 'Je hebt nog geen betaald abonnement.' }, 400);
      return await portal();
    }

    if (body?.action === 'checkout') {
      const planId = String(body.plan ?? '');
      const index = (plans ?? []).findIndex((p) => p.id === planId);
      if (index < 0) return json({ error: 'Onbekend abonnement.' }, 400);
      // Al een lopend abonnement? Dan wisselen via het klantportaal, niet een tweede abonnement afsluiten.
      if (household.stripe_subscription_id && household.stripe_customer_id && isActief(household.stripe_status)) return await portal();

      let customer = household.stripe_customer_id as string | null;
      if (!customer) {
        const c = await stripeApi<{ id: string }>(key, 'POST', 'customers', {
          name: household.name, email: user.email, metadata: { household_id: household.id },
        });
        customer = c.id;
        await admin.from('households').update({ stripe_customer_id: customer }).eq('id', household.id);
      }
      const session = await stripeApi<{ url: string }>(key, 'POST', 'checkout/sessions', {
        mode: 'subscription',
        customer,
        client_reference_id: household.id,
        line_items: [{ price: prices[index].id, quantity: 1 }],
        subscription_data: { metadata: { household_id: household.id, plan: planId } },
        metadata: { household_id: household.id, plan: planId },
        allow_promotion_codes: true,
        locale: 'nl',
        success_url: `${returnUrl}#/abonnement?betaald=1`,
        cancel_url: `${returnUrl}#/abonnement`,
      });
      return json({ url: session.url });
    }
    return json({ error: 'Ongeldige aanvraag' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: 'Stripe gaf een fout. Probeer het later nog eens.', code: 'stripe_error' }, 502);
  }
}

Deno.serve(async (req) => {
  const lang = await taalVan(req); // vóór handle(), die de body leest
  return vertaalAntwoord(await handle(req), lang);
});

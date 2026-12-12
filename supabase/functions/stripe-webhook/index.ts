// Supabase Edge Function: meldingen van Stripe (webhook). Zet het abonnement van een huishouden bij
// na betalen, wisselen, opzeggen of een mislukte betaling. Controleert altijd de handtekening.
// Haalt de subscription vers op bij Stripe, zodat de volgorde van meldingen niet uitmaakt.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { abonnementStand, controleerHandtekening, isActief, stripeApi } from '../_shared/stripe.ts';

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply({ error: 'Alleen POST' }, 405);
  const key = Deno.env.get('STRIPE_SECRET_KEY');
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  if (!key || !secret) return reply({ error: 'Betalen is nog niet ingesteld' }, 503);

  const payload = await req.text();
  if (!(await controleerHandtekening(payload, req.headers.get('Stripe-Signature'), secret))) return reply({ error: 'Ongeldige handtekening' }, 400);
  const event = JSON.parse(payload) as { type: string; data: { object: Record<string, unknown> } };
  const obj = event.data.object;

  let subscriptionId: string | null = null;
  if (event.type === 'checkout.session.completed' && obj.mode === 'subscription') subscriptionId = String(obj.subscription ?? '') || null;
  else if (event.type.startsWith('customer.subscription.')) subscriptionId = String(obj.id ?? '') || null;
  if (!subscriptionId) return reply({ ok: true, ignored: event.type });

  try {
    const sub = await stripeApi(key, 'GET', `subscriptions/${subscriptionId}`);
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const customer = String(sub.customer ?? '');
    let householdId = String((sub.metadata as Record<string, unknown>)?.household_id ?? '') || null;
    if (!householdId && customer) {
      const { data } = await admin.from('households').select('id').eq('stripe_customer_id', customer).maybeSingle();
      householdId = data?.id ?? null;
    }
    if (!householdId) {
      console.error('Geen huishouden bij subscription', subscriptionId);
      return reply({ ok: true, ignored: 'geen huishouden' });
    }
    const { data: household } = await admin.from('households').select('id,stripe_subscription_id,stripe_status').eq('id', householdId).maybeSingle();
    if (!household) return reply({ ok: true, ignored: 'huishouden bestaat niet meer' });

    const stand = abonnementStand(sub);
    // Een oud abonnement dat stopt mag een nieuwer, lopend abonnement niet overschrijven
    const otherActive = household.stripe_subscription_id && household.stripe_subscription_id !== subscriptionId && isActief(household.stripe_status);
    if (otherActive && !isActief(stand.status)) return reply({ ok: true, ignored: 'oud abonnement' });

    const { error } = await admin.from('households').update({
      plan: stand.plan,
      plan_until: stand.until,
      stripe_status: stand.status,
      stripe_subscription_id: stand.subscriptionId,
      ...(customer ? { stripe_customer_id: customer } : {}),
    }).eq('id', householdId);
    if (error) throw error;
    console.log(`Huishouden ${householdId}: ${stand.plan} (${stand.status})`);
    return reply({ ok: true });
  } catch (e) {
    console.error(e);
    return reply({ error: 'Verwerken mislukt' }, 500); // Stripe probeert het later opnieuw
  }
});

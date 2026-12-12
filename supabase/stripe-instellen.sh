#!/usr/bin/env bash
# Betalen met Stripe instellen voor een Supabase-project. Gebruik: stripe-instellen.sh <project-ref>
# Leest STRIPE_KEY (geheime Stripe-sleutel, uit GitHub-secrets) en SUPABASE_ACCESS_TOKEN uit de omgeving.
# Zonder STRIPE_KEY gebeurt er niets: betalen blijft dan uit (de app toont "binnenkort").
# Met sleutel: zet STRIPE_SECRET_KEY in Supabase, maakt (zo nodig) de webhook in Stripe aan en zet STRIPE_WEBHOOK_SECRET.
set -euo pipefail
ref="$1"
: "${SUPABASE_ACCESS_TOKEN:?SUPABASE_ACCESS_TOKEN ontbreekt}"
if [ -z "${STRIPE_KEY:-}" ]; then
  echo "::notice::Geen Stripe-sleutel voor $ref: betalen staat uit."
  exit 0
fi
case "$STRIPE_KEY" in
  sk_live_*|sk_test_*|rk_live_*|rk_test_*) ;;
  *) echo "::error::De Stripe-sleutel moet met sk_live_, sk_test_ (of rk_) beginnen."; exit 1 ;;
esac

supa() { curl -sS --fail-with-body -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" "$@"; }
stripe() { curl -sS --fail-with-body -u "$STRIPE_KEY:" -H "Stripe-Version: 2024-06-20" "$@"; }
zet_geheim() { jq -n --arg n "$1" --arg v "$2" '[{name: $n, value: $v}]' | supa -X POST "https://api.supabase.com/v1/projects/$ref/secrets" -d @- > /dev/null; }

zet_geheim STRIPE_SECRET_KEY "$STRIPE_KEY"

url="https://$ref.supabase.co/functions/v1/stripe-webhook"
events=(checkout.session.completed customer.subscription.created customer.subscription.updated customer.subscription.deleted)
event_args=()
for e in "${events[@]}"; do event_args+=(-d "enabled_events[]=$e"); done

endpoint=$(stripe "https://api.stripe.com/v1/webhook_endpoints?limit=100" | jq -r --arg u "$url" '[.data[] | select(.url == $u)][0].id // empty')
heeft_geheim=$(supa "https://api.supabase.com/v1/projects/$ref/secrets" | jq -r 'any(.[]; .name == "STRIPE_WEBHOOK_SECRET")')

if [ -n "$endpoint" ] && [ "$heeft_geheim" = true ]; then
  stripe -X POST "https://api.stripe.com/v1/webhook_endpoints/$endpoint" "${event_args[@]}" -d disabled=false > /dev/null
  echo "Stripe staat aan; webhook bestond al ($endpoint)."
  exit 0
fi
# Het geheim van een webhook krijg je alleen bij het aanmaken: bestaat hij al zonder geheim in Supabase, dan opnieuw.
[ -n "$endpoint" ] && stripe -X DELETE "https://api.stripe.com/v1/webhook_endpoints/$endpoint" > /dev/null
created=$(stripe -X POST https://api.stripe.com/v1/webhook_endpoints \
  -d "url=$url" -d "api_version=2024-06-20" --data-urlencode "description=Recepkes ($ref)" "${event_args[@]}")
zet_geheim STRIPE_WEBHOOK_SECRET "$(jq -r .secret <<<"$created")"
echo "Stripe staat aan; webhook aangemaakt ($(jq -r .id <<<"$created"))."

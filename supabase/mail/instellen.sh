#!/usr/bin/env bash
# Eigen afzender (SMTP, bv. Mailgun EU) en de mailtemplates van Recepkes instellen op een Supabase-project.
# Gebruik: supabase/mail/instellen.sh <project-ref> <site-url> <afzendernaam>
# Nodig in de omgeving: SUPABASE_ACCESS_TOKEN, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_AFZENDER.
set -euo pipefail
ref=$1; site=$2; naam=$3

missing=""
for v in SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS; do [ -n "${!v:-}" ] || missing="$missing $v"; done
if [ -n "$missing" ]; then
  echo "::notice::Geen eigen mailafzender ingesteld (ontbreekt:$missing). Supabase gebruikt zijn standaardmail."
  exit 0
fi

A=https://api.supabase.com/v1
api() { curl -sS --fail-with-body -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" "$@"; }

huidig=$(api "$A/projects/$ref/config/auth")
# Herstellinks mogen terug naar de app
toegestaan=$(jq -r --arg s "$site/**" '(.uri_allow_list // "") | split(",") | map(select(. != "")) | (if index($s) then . else . + [$s] end) | join(",")' <<<"$huidig")

node "$(dirname "$0")/templates.mjs" > templates.json
jq -n --slurpfile t templates.json \
  --arg host "$SMTP_HOST" --arg port "$SMTP_PORT" --arg user "$SMTP_USER" --arg pass "$SMTP_PASS" \
  --arg van "$MAIL_AFZENDER" --arg naam "$naam" --arg lijst "$toegestaan" '
  $t[0] + {
    smtp_host: $host, smtp_port: $port, smtp_user: $user, smtp_pass: $pass,
    smtp_admin_email: $van, smtp_sender_name: $naam,
    rate_limit_email_sent: 60,
    uri_allow_list: $lijst
  }' > mail-config.json
rm templates.json

if ! out=$(api -X PATCH "$A/projects/$ref/config/auth" -d @mail-config.json); then
  rm -f mail-config.json
  echo "::error::Supabase weigerde de mailinstellingen: $(jq -r '.message // .' <<<"$out" 2>/dev/null || echo "$out")"
  exit 1
fi
rm -f mail-config.json
echo "Mail ingesteld: afzender $naam <$MAIL_AFZENDER> via $SMTP_HOST, met de mailtemplates van Recepkes."

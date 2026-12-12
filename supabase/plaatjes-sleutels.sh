#!/usr/bin/env bash
# Zet de sleutels voor recept-plaatjes (Pexels en OpenAI) als Edge Function-secrets in Supabase.
# Gebruik: plaatjes-sleutels.sh <project-ref>
# Leest PEXELS_API_KEY en OPENAI_API_KEY uit de omgeving (GitHub-secrets); ontbrekende sleutels worden overgeslagen.
set -euo pipefail
ref="$1"
: "${SUPABASE_ACCESS_TOKEN:?SUPABASE_ACCESS_TOKEN ontbreekt}"
body=$(jq -n --arg p "${PEXELS_API_KEY:-}" --arg o "${OPENAI_API_KEY:-}" \
  '[{name: "PEXELS_API_KEY", value: $p}, {name: "OPENAI_API_KEY", value: $o}] | map(select(.value != ""))')
names=$(jq -r 'map(.name) | join(" en ")' <<<"$body")
[ -n "${PEXELS_API_KEY:-}" ] || echo "::notice::PEXELS_API_KEY ontbreekt in GitHub-secrets: Chefke kan nog geen foto's zoeken."
[ -n "${OPENAI_API_KEY:-}" ] || echo "::notice::OPENAI_API_KEY ontbreekt in GitHub-secrets: Chefke kan nog geen AI-plaatjes maken."
if [ "$body" = "[]" ]; then
  exit 0
fi
curl -sS --fail-with-body -X POST "https://api.supabase.com/v1/projects/$ref/secrets" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" -d "$body" > /dev/null
echo "Plaatjes-sleutels ingesteld: $names"

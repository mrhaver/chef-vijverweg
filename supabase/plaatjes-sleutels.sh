#!/usr/bin/env bash
# Zet de Pexels-sleutel (foto's zoeken bij recepten) als Edge Function-secret in Supabase.
# Gebruik: plaatjes-sleutels.sh <project-ref>
# Leest PEXELS_API_KEY uit de omgeving (GitHub-secret); zonder sleutel wordt deze stap overgeslagen.
set -euo pipefail
ref="$1"
: "${SUPABASE_ACCESS_TOKEN:?SUPABASE_ACCESS_TOKEN ontbreekt}"
if [ -z "${PEXELS_API_KEY:-}" ]; then
  echo "::notice::PEXELS_API_KEY ontbreekt in GitHub-secrets: Chefke kan nog geen foto's zoeken."
  exit 0
fi
jq -n --arg p "$PEXELS_API_KEY" '[{name: "PEXELS_API_KEY", value: $p}]' \
  | curl -sS --fail-with-body -X POST "https://api.supabase.com/v1/projects/$ref/secrets" \
      -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" -d @- > /dev/null
echo "PEXELS_API_KEY ingesteld."

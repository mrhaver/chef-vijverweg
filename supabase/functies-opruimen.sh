#!/usr/bin/env bash
# Verwijdert Edge Functions die niet meer in de repo staan (supabase functions deploy laat ze anders staan).
# Gebruik: functies-opruimen.sh <project-ref>
set -euo pipefail
ref="$1"
: "${SUPABASE_ACCESS_TOKEN:?SUPABASE_ACCESS_TOKEN ontbreekt}"
# recipe-image: AI-plaatjes in Supabase-opslag, weer opgeheven (voorlopig alleen links naar foto's buiten ons platform)
for fn in recipe-image; do
  [ -d "supabase/functions/$fn" ] && continue
  code=$(curl -sS -o /dev/null -w '%{http_code}' -X DELETE "https://api.supabase.com/v1/projects/$ref/functions/$fn" \
    -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN")
  case "$code" in
    2*) echo "Edge Function $fn verwijderd." ;;
    404) echo "Edge Function $fn bestaat niet (meer)." ;;
    *) echo "::warning::Verwijderen van Edge Function $fn gaf HTTP $code." ;;
  esac
done

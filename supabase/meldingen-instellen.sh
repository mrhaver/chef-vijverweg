#!/usr/bin/env bash
# Pushmeldingen instellen voor een Supabase-project. Gebruik: meldingen-instellen.sh <project-ref>
# - Maakt één keer een VAPID-sleutelpaar aan (als het er nog niet is) en zet het als Edge Function-secrets
#   VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY. De privésleutel komt nergens anders (niet in de log, niet in de repo).
#   Nooit vervangen: dan moeten alle toestellen zich opnieuw aanmelden.
# - Vertelt de database waar de Edge Function 'meldingen' staat (voor pg_cron).
set -euo pipefail
ref="$1"
: "${SUPABASE_ACCESS_TOKEN:?SUPABASE_ACCESS_TOKEN ontbreekt}"
supa() { curl -sS --fail-with-body -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" "$@"; }

if [ "$(supa "https://api.supabase.com/v1/projects/$ref/secrets" | jq -r 'any(.[]; .name == "VAPID_PRIVATE_KEY")')" = true ]; then
  echo "VAPID-sleutels bestonden al."
else
  node -e '
    const c = require("crypto");
    const j = c.generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ format: "jwk" });
    const pub = Buffer.concat([Buffer.from([4]), Buffer.from(j.x, "base64url"), Buffer.from(j.y, "base64url")]).toString("base64url");
    process.stdout.write(JSON.stringify([{ name: "VAPID_PUBLIC_KEY", value: pub }, { name: "VAPID_PRIVATE_KEY", value: j.d }]));
  ' | supa -X POST "https://api.supabase.com/v1/projects/$ref/secrets" -d @- > /dev/null
  echo "VAPID-sleutels aangemaakt."
fi

# Even wachten tot de functie de nieuwe secrets ziet, dan het adres laten vastleggen
for i in 1 2 3 4 5; do
  if res=$(curl -sS --fail-with-body -X POST "https://$ref.supabase.co/functions/v1/meldingen" \
        -H "Content-Type: application/json" -d '{"action":"instellen"}') && [ "$(jq -r .enabled <<< "$res")" = true ]; then
    echo "Pushmeldingen staan aan."
    exit 0
  fi
  sleep $((i * 5))
done
echo "::warning::De functie 'meldingen' meldt nog geen sleutels; bij de volgende uitrol opnieuw proberen."

#!/usr/bin/env bash
set -eu

if [[ -z "${GOOGLE_MAPS_DEMO_KEY:-}" ]]; then
  read -rsp 'Paste your Google Maps Demo Key and press Enter (input hidden): ' GOOGLE_MAPS_DEMO_KEY
  echo
fi
[[ -n "$GOOGLE_MAPS_DEMO_KEY" ]] || { echo 'A Demo Key is required.' >&2; exit 1; }

port=${PORT:-8787}
if [[ -z "${EXPO_PUBLIC_PLACES_SERVICE_URL:-}" ]]; then
  lan_ip=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)
  [[ -n "$lan_ip" ]] || { echo 'Set EXPO_PUBLIC_PLACES_SERVICE_URL to http://<computer LAN IP>:'"$port" >&2; exit 1; }
  export EXPO_PUBLIC_PLACES_SERVICE_URL="http://$lan_ip:$port"
fi

GOOGLE_MAPS_DEMO_KEY="$GOOGLE_MAPS_DEMO_KEY" PORT="$port" node server/photos.cjs &
service_pid=$!
trap 'kill "$service_pid" 2>/dev/null || true' EXIT
unset GOOGLE_MAPS_DEMO_KEY
sleep 0.3
kill -0 "$service_pid" || exit 1
export EXPO_PUBLIC_PLACES_DEMO=1
npx expo start --lan

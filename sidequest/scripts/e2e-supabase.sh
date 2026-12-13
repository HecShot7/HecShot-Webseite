#!/usr/bin/env bash
# Starts a throwaway local Supabase stack (Docker) with this repo's migrations,
# builds the app against it and runs the two-player smoke test in real browsers.
# Usage: npm run test:e2e:supabase      (needs Docker; first run pulls the images)
set -euo pipefail
cd "$(dirname "$0")/.."
APP=$PWD
WORK=$(mktemp -d)
SB="npx -y supabase@3"
export SUPABASE_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1
cleanup() {
  [ -n "${PREVIEW:-}" ] && kill "$PREVIEW" 2>/dev/null || true
  (cd "$WORK" && $SB stop --no-backup >/dev/null 2>&1) || true
  rm -rf "$WORK"
}
trap cleanup EXIT

cd "$WORK"
$SB init --force >/dev/null
cp -r "$APP/supabase/migrations" supabase/
# only what the app talks to
$SB start -x studio,imgproxy,mailpit,vector,logflare,supavisor,postgres-meta,edge-runtime >/dev/null
STATUS=$($SB status -o json)
key() { node -e "const s=JSON.parse(process.argv[1]);console.log(s[process.argv[2]])" "$STATUS" "$1"; }
API=$(key API_URL)
ANON=$(key ANON_KEY)

cd "$APP"
VITE_SUPABASE_URL=$API VITE_SUPABASE_ANON_KEY=$ANON npx vite build --outDir "$WORK/dist" --emptyOutDir >/dev/null
npx vite preview --outDir "$WORK/dist" --port 4174 --strictPort >"$WORK/preview.log" 2>&1 &
PREVIEW=$!
for _ in $(seq 240); do curl -sf http://localhost:4174/ >/dev/null && break; sleep 0.5; done
curl -sf http://localhost:4174/ >/dev/null || { echo "preview server did not start"; cat "$WORK/preview.log"; exit 1; }
node scripts/e2e-supabase.mjs http://localhost:4174/

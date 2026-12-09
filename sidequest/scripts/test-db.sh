#!/usr/bin/env bash
# Runs the Supabase migration on a throwaway local PostgreSQL and executes the
# gameplay-loop test (two players, mission → accept → complete → confirm → rewards once).
set -euo pipefail
cd "$(dirname "$0")/.."
PGBIN=${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1)}
DIR=$(mktemp -d)
trap '"$PGBIN/pg_ctl" -D "$DIR/data" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
RUNAS=()
if [ "$(id -u)" = "0" ]; then chown -R postgres "$DIR"; RUNAS=(runuser -u postgres --); fi
"${RUNAS[@]}" "$PGBIN/initdb" -D "$DIR/data" -A trust -U postgres >/dev/null
"${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$DIR/data" -o "-k $DIR -p 54329 -c listen_addresses=''" -l "$DIR/log" start >/dev/null
PSQL=("${RUNAS[@]}" psql -h "$DIR" -p 54329 -U postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -c "create database sq" >/dev/null
"${PSQL[@]}" -d sq -f supabase/tests/00_supabase_stub.sql >/dev/null
for f in supabase/migrations/*.sql; do "${PSQL[@]}" -d sq -f "$f" >/dev/null; done
echo "✓ migrations applied"
for f in supabase/tests/[1-9]*.sql; do
  "${PSQL[@]}" -d sq -o /dev/null -f "$f" 2>&1 | sed -E "s/^psql:[^ ]+ NOTICE:  //"
done

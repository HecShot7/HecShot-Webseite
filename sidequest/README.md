# SIDEQUEST – Life is an Open World

A mobile-first PWA that turns real life into an open-world RPG: missions instead of to-dos, a crew instead of reminders, and your city as the map.
The technical plan is in [`docs/PLAN.md`](docs/PLAN.md).

## Quick start (demo mode, no backend)

```bash
cd sidequest
npm install
npm run dev            # http://localhost:5173 → "Demo-Modus"
```

Demo mode runs entirely in your browser (localStorage) and is clearly labelled as such.
Enter crew code **NOVA77** to connect with Nova, a simulated partner.
To play both sides yourself, open a second tab and use *Einstellungen → Demo-Modus → Als Nova spielen*. Nova acts on her own only while nobody is playing her.

## Production with Supabase

1. Create a Supabase project and run the migration, either with `supabase db push` or by pasting `supabase/migrations/20261209000000_core_game.sql` into the SQL editor.
2. Under Auth, enable email/password. Set the Site URL to your deployment URL.
3. Copy `.env.example` to `.env.local`, then fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Only the public anon key goes there, never the service-role key.
4. Run `npm run build` and deploy `dist/` as static files. Any HTTPS host works; routing is hash-based.

Supabase creates the realtime publication and the private storage buckets (`avatars`, `mission-media`, `chat-media`) in the same migration.
Rewards, caps and level curves live in `public.game_config` and can be adjusted there.

## Tests

```bash
npm test               # rules (vitest)
npm run test:db        # full gameplay loop and security tests against a real Postgres (needs a local postgres binary)
npm run build && npx vite preview --port 4173 &
npm run test:e2e       # two-tab demo loop with Playwright; screenshots go to test-results/
npm run test:e2e:shop  # shop: demo credits → buy → auto-equip → level lock
```

## Structure

```
src/game/        rules & config (rewards, curves, caps; mirrors the SQL)
src/lib/backend/ Backend interface, SupabaseBackend, DemoBackend
src/lib/store    GameProvider: snapshot, actions, toasts, Mission Complete queue
src/screens/     World, Quests, Phone/Chat, Crew, Player, Settings, Onboarding, MissionDetail, MissionEditor
src/map/         MapLibre map + "Vice Night" style (OpenStreetMap data)
supabase/        migration + SQL tests
```

Map data © OpenStreetMap contributors, tiles by OpenFreeMap. All graphics, sounds and logos are original; there are no assets from other games.

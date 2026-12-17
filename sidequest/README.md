# SIDEQUEST – Life is an Open World

A mobile-first PWA that turns real life into an open-world RPG: missions instead of to-dos, a crew instead of reminders, and your city as the map.
The technical plan is in [`docs/PLAN.md`](docs/PLAN.md).

What gives the game its purpose:

- **Story campaign:** five acts told by Juno, a fictional fixer. Each act's goals are real progress the server already measures (missions, GPS check-ins, crew, quest days, duo level); closing an act books XP and Credits exactly once (`claim_story_act`).
- **Territory ("Revier"):** every verified GPS check-in uncovers a ~200 m block on your map; an optional fog of war hides the rest. Only you see your blocks.
- **Crew coup:** one shared goal per week for you and your crew. Every rewarded mission by anyone in the crew counts; a bigger crew means a bigger goal and a bigger payout. Everyone who contributed at least one mission claims it once (`claim_crew_coup`).
- **3D character:** a realistic, morphable human built on the MakeHuman base mesh, morph targets and skeleton (all CC0, see below). Heritage blend (two fictional parents), body type, 22 face and body sliders and every wardrobe item: photo skin textures tinted to the chosen tone, real clothes, shoes, hair, brows and lashes (MakeHuman proxy meshes fitted to every body shape and recoloured with the item's colours), hats and glasses fitted to the measured head and hair, tattoos in the skin shader, idle breathing and blinking. Loaded only where it is shown (~1 MB model, then only the pieces a character wears, cached on use); without WebGL the 2D portrait is used.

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

1. Create a Supabase project and apply all migrations: `supabase link` then `supabase db push` (or paste every file in `supabase/migrations/` into the SQL editor, in name order).
2. Under Auth, enable email/password. Set the Site URL to your deployment URL.
3. Copy `.env.example` to `.env.local`, then fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Only the public anon key goes there, never the service-role key.
4. Run `npm run build` and deploy `dist/` as static files. Any HTTPS host works; routing is hash-based.
5. Optional, but recommended: set up push notifications (below).

Supabase creates the realtime publication and the private storage buckets (`avatars`, `mission-media`, `chat-media`) in the same migration.
Rewards, daily caps and level curves live in `public.game_config` and can be adjusted there.

### Push notifications

The database decides what is pushed (each player's switches, quiet hours, muted chats, blocks) and queues it in `push_outbox`. The edge function `push-dispatch` sends it.

```bash
npx web-push generate-vapid-keys            # once; keep the private key secret
supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:you@example.com \
  PUSH_DISPATCH_SECRET=$(openssl rand -hex 32)
supabase functions deploy push-dispatch --no-verify-jwt   # it checks its own shared secret
supabase functions deploy osm-proxy                       # cached hotspots + place search for signed-in players
```

Put the public key into `.env.local` as `VITE_VAPID_PUBLIC_KEY` and rebuild. Then, in the SQL editor, let the database wake the function right away (needs the `pg_net` extension) and add a once-a-minute safety net (needs `pg_cron`):

```sql
select vault.create_secret('https://<project>.supabase.co/functions/v1/push-dispatch', 'push_dispatch_url');
select vault.create_secret('<the PUSH_DISPATCH_SECRET from above>', 'push_dispatch_secret');
select cron.schedule('push-dispatch', '* * * * *', $$ select public.push_kick() $$);
```

`osm-proxy` caches hotspot and search answers for all players and rate-limits each one, so the public OpenStreetMap services see a fraction of the traffic. Optional secrets: `OVERPASS_URL`, `NOMINATIM_URL` (own instances) and `OSM_CONTACT` (contact for the User-Agent). If it isn't deployed, the app falls back to the public services.

Without the push steps nothing breaks: the in-game notifications work as before, and the push switch in the settings says that push isn't set up yet.

## Tests

```bash
npm run check          # typecheck, lint, unit tests, database tests
npm test               # rules (vitest)
npm run test:db        # gameplay loop, security, anti-farm and push tests against a real Postgres (needs a local postgres binary)
npm run build && npm run test:e2e:all   # every Playwright flow against the production build; screenshots go to test-results/
npm run test:e2e:supabase  # two players in two browsers against a real local Supabase stack (needs Docker)
```

CI (`.github/workflows/sidequest.yml`) runs all of the above on every push.

## Structure

```
src/game/        rules & config (rewards, curves, caps, story, look; mirrors the SQL)
src/three/       3D character: human/ (model loader, morphs, rig, skin, worn meshes + item mapping, accessories), stage
src/lib/backend/ Backend interface, SupabaseBackend, DemoBackend
src/lib/store    GameProvider: snapshot, actions, toasts, Mission Complete queue
src/screens/     World, Story, Quests, Phone/Chat, Crew, Player, Settings, Onboarding, MissionDetail, MissionEditor
src/map/         MapLibre map + "Vice Night" style (OpenStreetMap data)
supabase/        migration + SQL tests
```

Map data © OpenStreetMap contributors, tiles by OpenFreeMap. All graphics, sounds and logos are original; there are no assets from other games.

## Third-party assets

The 3D body (`src/three/human/human.bin`) is packed from the [MakeHuman](https://github.com/makehumancommunity/makehuman) base mesh, targets and default skeleton/weights, released under **CC0 1.0** (`LICENSE.ASSETS.md` in that repository). Rebuild with `python3 scripts/build-human.py` (pass the `makehuman/data` folder of a checkout as the first argument).

Clothes, hair, shoes, brows, lashes and skin textures (`src/three/human/wear/`) are MakeHuman system assets and the community packs suits01, dress01 and hair01 (authors: Margaret Toigo, Elvaerwyn, culturalibre, RehmanPolanski, aethelraed, mindfront), all **CC0 1.0**, taken as data from the npm package `ara3d-data` (its `assets/LICENSE.txt` lists the sources; no code is used). Only the pieces the app maps items to are packed (`src/three/human/outfit.ts`). Rebuild: `npm pack ara3d-data && tar xzf ara3d-data-*.tgz`, then `python3 scripts/build-human.py <makehuman/data> package/assets`.

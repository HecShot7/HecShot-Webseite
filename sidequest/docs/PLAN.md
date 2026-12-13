# SIDEQUEST – Technischer Implementierungsplan

> Your World. Your Story. Your Game.

## 1. Architektur

```
┌──────────── PWA (React 19 · TypeScript · Tailwind v4 · motion) ────────────┐
│ Screens: Boot/Auth · Onboarding · World · Quests · Phone · Crew · Player   │
│ Overlays: Mission · Editor · Chat · Settings · Mission Complete            │
│                                                                            │
│ GameProvider (store.tsx) ── Snapshot ──▶ UI                                │
│        │ act(fn) → Backend-RPC → refresh() → digest (Toasts / Rewards)     │
│        ▼                                                                   │
│ Backend-Interface ─┬─ SupabaseBackend (Produktion)                         │
│                    └─ DemoBackend (localStorage, klar markierter Demo-Modus)│
└────────────────────────────────────────────────────────────────────────────┘
            │ supabase-js (anon key + Nutzer-JWT, RLS)
            ▼
┌──────────── Supabase ──────────────────────────────────────────────────────┐
│ Auth · Postgres (RLS überall) · RPCs (security definer) · Realtime ·       │
│ Storage (private Buckets: avatars, mission-media, chat-media)              │
└────────────────────────────────────────────────────────────────────────────┘
Karte: MapLibre GL + OpenStreetMap-Daten (OpenFreeMap-Vektortiles, eigener „Vice Night“-Style)
Suche: Nominatim (nur auf Absenden, kein Autocomplete-Spam) · Navigation: externe Apps
```

**Grundsatz:** Der Client *zeigt* Spielwerte, er *berechnet* sie nie verbindlich.
Jede Belohnung entsteht in einer Postgres-Funktion, in einer Transaktion, mit Unique-Constraints als letzter Schutz.

## 2. Datenmodell (Migration `supabase/migrations/20261209000000_core_game.sql`)

| Bereich | Tabellen |
|---|---|
| Spieler | `profiles`, `user_settings`, `player_skills` |
| Beziehungen | `connections` (eindeutiges Paar, Typ partner/friend/family/crew, Respekt, Duo-Level, Block) |
| Missionen | `missions`, `mission_objectives`, `mission_assignments` (unique mission+assignee), `mission_completions` (unique assignment) |
| Routinen | `recurring_quests`, `quest_completions` (unique quest+Tag), `goals` |
| Ökonomie | `xp_transactions`, `credit_transactions`, `bond_transactions` (unique Quelle) |
| Welt | `saved_locations` (Orte, Safehouses – privat oder mit Verbindung geteilt) |
| Kommunikation | `conversations`, `conversation_members`, `messages`, `notifications` |
| Balancing | `game_config` (Reward-Tabelle, Kurven, Ränge, Caps – serverseitig änderbar) |

Fortschrittsspalten (`xp_total`, `credits`, `bond_points` …) haben **keine** Update-Grants für Clients;
sie ändern sich ausschließlich über `book_rewards()` / `grant_mission_rewards()`.

## 3. Spielmechanik

- **Belohnungstabelle** (fix aus der Spezifikation, in `game_config`):
  Mini 20/10/2 · Easy 50/25/5 · Normal 100/50/10 · Hard 200/100/20 · Epic 400/200/40 · Legendary 750/375/75 (XP/Credits/Respekt).
- **Exactly-once:** `mission_completions.assignment_id` und `*_transactions.source` sind unique;
  Statuswechsel nur über RPCs mit `for update`-Locks.
- **Anti-Farming:**
  - Eigene Missionen/Quests: max. 600 XP pro Tag (Credits proportional gekürzt), max. Schwierigkeit „Hard“; Daily Quests max. „Normal“.
  - Missionen von anderen: max. 8 belohnte Missionen pro Auftraggeber und Tag.
  - Auftraggeber erhält keine XP für Missionen an andere; Respekt gibt es nur bei bestätigter Verbindung.
  - Co-op/Joint: Respekt ×1,5.
- **Abschlussarten:** Selbstbestätigung, Auftraggeber bestätigt, Foto, Messwert, Checkliste, GPS-Check-in (Radius + Genauigkeitstoleranz ≤ 50 m, serverseitig geprüft), gemeinsamer Abschluss.
- **Level:** XP-Kurve `100 · L^1,25`, Ränge Rookie → Main Character; Duo-Level aus Respekt (`40 · L^1,2`); Skills mit eigener Kurve.
- **Missionsstatus:** draft, available, scheduled, accepted, in_progress, paused, awaiting_confirmation, completed, declined, expired, cancelled.

## 4. Sicherheit & Datenschutz

- RLS auf jeder Tabelle; Sichtbarkeit von Profilen nur für verbundene Spieler (`can_see_profile`), keine öffentlichen Profile.
- Interne Funktionen: `execute` für `anon`/`authenticated` entzogen. Nur die Client-RPCs sind aufrufbar.
- Storage: private Buckets, Pfad beginnt mit der User-ID, Auslieferung über Signed URLs.
- Standort: nur bei geöffneter Karte (`watchPosition` stoppt beim Verlassen/Hintergrund), Einwilligung jederzeit widerrufbar, Standort-Teilen im Chat ist einmalig und explizit. Kein Hintergrund-Tracking.
- Blockieren, Datenexport (`export_my_data`, JSON) und Kontolöschung (`delete_my_account`, kaskadierend + Storage) sind in den Einstellungen.
- Keine Gesundheitsdaten-Anbindung; Werte werden manuell eingetragen.
- Im Frontend liegt nur der öffentliche Anon-Key; der Service-Role-Key wird nie benötigt.

## 5. Phasen

**Phase 1 (umgesetzt):** Gaming-UI, Auth, Onboarding mit Tutorial-Mission, Charakter, Verbindungen per Code/Link,
OSM-Karte mit Markern/Suche/Standort/GPS-Check-in/Orten/Safehouses, Missionen erstellen/senden/annehmen/verschieben/abstimmen/abschließen/bestätigen,
Daily Quests & Ziele, XP/Credits/Respekt/Level/Skills, Realtime-Chat mit „Als Mission senden“, Mission-Complete-Sequenz, Benachrichtigungen mit Ruhezeiten, PWA.

**Phase 1.5 (umgesetzt): Charakter & Shopping.** Charakter-Editor mit 10 Slots (Haut, Augen, Frisur, Haarfarbe, Bart,
Outfit, Kopf, Brille, Hals, Kulisse) und vier Läden (Fade Street Barber, Vice Threads, Bling & Shades, Sunset Studio).
Katalog in `src/game/wardrobe.ts`, gespiegelt in `shop_items` (Parität per Unit-Test geprüft). Kauf nur über die RPC `buy_item`
(atomar: Credits sperren, abbuchen, Ledger-Eintrag, `player_items`); ein Trigger auf `profiles.avatar` lässt nur Gratis-,
gekaufte oder freigeschaltete Teile zu. Seltene Teile sind an Level, abgeschlossene Missionen oder Duo-Level gebunden;
Belohnungsteile (Crew-Jacke, MVP-Jersey, Duo-Kulisse) sind nicht käuflich, nur verdienbar.

**Phase 1.6 (umgesetzt): Auftragsbrett & Hotspots.** „Bond“ heißt in der Oberfläche jetzt „Respekt“ (intern bleibt `bond_points`).
Auftragsbrett mit über 130 fertigen Missionen in 10 Kategorien (`src/game/activities.ts`) – selbst starten oder an die Crew schicken,
Vorschläge für Daily Quests, Hotspots auf der Karte: echte Orte aus OpenStreetMap (Overpass, nur auf Knopfdruck, 1 h Cache) in 13 Kategorien,
jeweils mit passenden Aufträgen und GPS-Check-in. Vorlagen füllen nur den Editor; Belohnungen rechnet weiterhin der Server.

**Phase 1.7 (umgesetzt): Creator 2.0, Einstellungen, Missionsbrett XL.** Charakter-Editor mit 20 Bereichen und rund 190 Teilen im Neon-Noir-Stil,
rund 35 Einstellungen (Gerät: Akzentfarbe, Textgröße, Kontrast, Karte, Sound, Einheiten, 12/24 h, Startbildschirm; Server: „per Code auffindbar“
und „Missionen annehmen“, in `request_connection` bzw. per Trigger erzwungen), 406 Missionen in 17 Kategorien. Testlinks bringen Kartenkacheln
für die Ortenau und Berlin mit (`VITE_BUNDLED_MAP=1`), weil die Vorschau keine Kartenserver erreicht; die echte App nutzt immer die Live-Karte.

**Phase 1.8 (umgesetzt): Erfolge & Titel.** 36 Erfolge in 11 Kategorien (`src/game/achievements.ts`, gespiegelt in `achievements`).
Freigeschaltet wird nur auf dem Server: Trigger auf Abschlüssen, Quests, Verbindungen, Orten, Shop-Käufen, Skills und XP rufen
`check_achievements` in derselben Transaktion auf; der Primärschlüssel auf `player_achievements` und eine deterministische Ledger-ID sorgen dafür,
dass jede Belohnung genau einmal gebucht wird. Titel (`profiles.title`) lassen sich nur tragen, wenn der Erfolg verdient ist (Trigger), und sind für die Crew sichtbar.

**Phase 2 (nicht gebaut, bewusst ohne Platzhalter):** reale Belohnungen mit Credits einlösen, Missionsketten/Storylines,
Push-Benachrichtigungen (Web Push via Edge Function), Crew-Gruppen mit gemeinsamen Zielen, Kalender-Integration.

**Phase 3:** Events/Saisons, Random Events nach Ort/Zeit, Health-Integrationen über native Wrapper, Moderation & Reporting, Analytics ohne Tracking-Profile.

## 6. Tests

| Ebene | Befehl | Inhalt |
|---|---|---|
| Datenbank | `npm run test:db` | Echte Postgres-Instanz mit Supabase-Stubs: kompletter Loop, RLS-Angriffe, Doppelbuchung, Caps, GPS, Ablauf, Block, Export, Löschung |
| Regeln | `npm test` | Belohnungstabelle, Kurven, Ränge, Caps, GPS, Quest-Perioden |
| End-to-End | `npm run test:e2e[:shop\|:board\|:settings\|:achievements]` | Zwei Tabs im Demo-Modus: A erstellt → B sieht Mission in Chat & Karte → nimmt an → schließt ab → A bestätigt → einmalige Belohnung → Mission Complete → gemeinsamer Respekt |

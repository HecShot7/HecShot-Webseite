-- Gameplay loop + security test. Runs as the real `authenticated` role with RLS active.
\set ON_ERROR_STOP 1
set client_min_messages = notice;

create schema t;
grant usage on schema t to authenticated;
create function t.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'FAIL: %', msg; end if;
  raise notice 'ok - %', msg;
end $$;
create function t.fails(stmt text, pattern text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlerrm not ilike '%' || pattern || '%' then
      raise exception 'FAIL: wrong error for [%]: % (expected %)', stmt, sqlerrm, pattern;
    end if;
    raise notice 'ok - rejected: % → %', left(stmt, 60), sqlerrm;
    return;
  end;
  raise exception 'FAIL: expected error (%) but succeeded: %', pattern, stmt;
end $$;
create function t.v(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on all functions in schema t to authenticated;

-- three players: A (Alex), B (Bea), C (stranger)
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test'),
  ('cccccccc-0000-0000-0000-000000000003', 'c@test');
select set_config('t.a', 'aaaaaaaa-0000-0000-0000-000000000001', false),
       set_config('t.b', 'bbbbbbbb-0000-0000-0000-000000000002', false),
       set_config('t.c', 'cccccccc-0000-0000-0000-000000000003', false);
select set_config('t.code_a', invite_code, false) from public.profiles where id = t.v('a');

-- ------------------------------------------------------------- A: profile
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
update public.profiles set player_name = 'Alex', onboarded = true where id = t.v('a');
select t.fails($$update public.profiles set xp_total = 999999 where id = t.v('a')$$, 'permission denied');
select t.fails($$insert into public.xp_transactions (user_id, amount, source_type, source_id, reason) values (t.v('a'), 5000, 'mission', gen_random_uuid(), 'cheat')$$, 'permission denied');
select t.fails($$select public.grant_mission_rewards(gen_random_uuid())$$, 'permission denied');
select t.fails($$select public.create_mission(jsonb_build_object('title','x','difficulty','normal','recipientIds', jsonb_build_array(t.v('b'))))$$, 'nicht mit dir verbunden');

-- ------------------------------------------------------------- B connects to A
select set_config('request.jwt.claim.sub', current_setting('t.b'), false);
update public.profiles set player_name = 'Bea', onboarded = true where id = t.v('b');
select t.ok((select count(*) from public.profiles where id = t.v('a')) = 0, 'B cannot see A before connecting');
select t.ok((public.request_connection(current_setting('t.code_a'), 'partner'))->>'status' = 'pending', 'B sends partner request');
select t.ok((select count(*) from public.profiles where id = t.v('a')) = 1, 'pending request reveals profile');

select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select set_config('t.conn', id::text, false) from public.connections where addressee_id = t.v('a');
select public.respond_connection(t.v('conn'), true);
select t.ok((select status from public.connections where id = t.v('conn')) = 'accepted', 'A accepts → connected');

-- ------------------------------------------------------------- 1. A creates a mission for B
select set_config('t.m1', public.create_mission(jsonb_build_object(
  'title', 'Blumen auf dem Heimweg', 'description', 'Die bunten vom Markt', 'type', 'relationship',
  'difficulty', 'normal', 'skills', jsonb_build_array('social'), 'recipientIds', jsonb_build_array(t.v('b')),
  'completionMethod', 'creator', 'objectives', jsonb_build_array('Blumen kaufen', 'Nach Hause bringen'),
  'lat', 52.52, 'lng', 13.405, 'placeName', 'Markt'))::text, false);
select t.ok((select reward_xp from public.missions where id = t.v('m1')) = 100, 'rewards derived from difficulty (normal = 100 XP)');

-- ------------------------------------------------------------- C: stranger sees nothing
select set_config('request.jwt.claim.sub', current_setting('t.c'), false);
select t.ok((select count(*) from public.missions) = 0, 'stranger cannot see missions');
select t.ok((select count(*) from public.messages) = 0, 'stranger cannot read messages');
select t.ok((select count(*) from public.profiles) = 1, 'stranger only sees own profile');

-- ------------------------------------------------------------- 2. B receives mission in chat + notification
select set_config('request.jwt.claim.sub', current_setting('t.b'), false);
select t.ok((select count(*) from public.messages where kind = 'mission' and mission_id = t.v('m1')) = 1, 'B gets mission card in chat');
select t.ok((select count(*) from public.notifications where type = 'mission_new') = 1, 'B gets New Mission notification');
select set_config('t.a1', id::text, false) from public.mission_assignments where mission_id = t.v('m1') and assignee_id = t.v('b');
select t.ok((select status from public.mission_assignments where id = t.v('a1')) = 'available', 'assignment is available');
select t.fails($$select public.submit_completion(t.v('a1'))$$, 'nicht aktiv');
select t.fails($$insert into public.messages (conversation_id, sender_id, kind, body, mission_id) select conversation_id, t.v('b'), 'mission', 'fake', t.v('m1') from public.conversation_members where user_id = t.v('b') limit 1$$, 'row-level security');

-- ------------------------------------------------------------- 3. B accepts
select t.ok(public.respond_mission(t.v('a1'), 'accept') = 'accepted', 'B accepts the mission');
-- ------------------------------------------------------------- 4. B does it
select t.fails($$select public.submit_completion(t.v('a1'))$$, 'Teilaufgabe');
select public.toggle_objective(t.v('a1'), id, true) from public.mission_objectives where mission_id = t.v('m1');
select t.ok((select status from public.mission_assignments where id = t.v('a1')) = 'in_progress', 'checking objectives starts the mission');
select t.ok((public.submit_completion(t.v('a1'), '{"note":"Erledigt!"}'))->>'status' = 'awaiting_confirmation', 'B submits → waits for confirmation');
select t.ok((select xp_total from public.profiles where id = t.v('b')) = 0, 'no XP before confirmation');
select t.fails($$select public.confirm_completion(t.v('a1'), true)$$, 'Nur der Auftraggeber');

-- ------------------------------------------------------------- 5. A confirms → rewards
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select t.ok((public.confirm_completion(t.v('a1'), true, 'Danke dir!'))->>'xp' = '100', 'A confirms → 100 XP granted');
select t.fails($$select public.confirm_completion(t.v('a1'), true)$$, 'Keine Bestätigung offen');

-- ------------------------------------------------------------- 6. exactly once
select set_config('request.jwt.claim.sub', current_setting('t.b'), false);
select t.fails($$select public.submit_completion(t.v('a1'))$$, 'bereits abgeschlossen');
select t.ok((select xp_total from public.profiles where id = t.v('b')) = 100, 'B has exactly 100 XP');
select t.ok((select sum(amount) from public.credit_transactions where user_id = t.v('b') and source_type = 'mission') = 50, 'B earned exactly 50 mission credits');
select t.ok((select credits from public.profiles where id = t.v('b')) = (select sum(amount) from public.credit_transactions where user_id = t.v('b')), 'balance = ledger (mission + achievements)');
select t.ok((select count(*) from public.xp_transactions) = 1, 'one XP transaction');
select t.ok((select balance_after from public.credit_transactions order by created_at desc, balance_after desc limit 1) = (select credits from public.profiles where id = t.v('b')), 'credit ledger balance');
select t.ok((select xp from public.player_skills where skill = 'social') = 100, 'skill Social +100');
-- ------------------------------------------------------------- 7. complete screen data
select t.ok((select payload->>'creatorNote' from public.notifications where type = 'mission_complete') = 'Danke dir!', 'Mission Complete notification carries creator message');
-- ------------------------------------------------------------- 8. both see shared progress
select t.ok((select bond_points from public.connections where id = t.v('conn')) = 10, 'B sees bond 10');
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select t.ok((select bond_points from public.connections where id = t.v('conn')) = 10 and (select shared_missions from public.connections where id = t.v('conn')) = 1, 'A sees bond 10 / 1 shared mission');
select t.ok((select count(*) from public.notifications where type = 'mission_update' and title = 'Mission geschafft') = 1, 'A notified about completion');

-- ------------------------------------------------------------- self missions, GPS & caps
select t.fails($$select public.create_mission(jsonb_build_object('title','Weltrekord','difficulty','epic','recipientIds', jsonb_build_array(t.v('a'))))$$, 'höchstens');
select set_config('t.m2', public.create_mission(jsonb_build_object('title', 'Zum Aussichtspunkt', 'type', 'exploration', 'difficulty', 'hard',
  'skills', jsonb_build_array('exploration','fitness'), 'recipientIds', jsonb_build_array(t.v('a')), 'completionMethod', 'gps',
  'lat', 52.5163, 'lng', 13.3777, 'radiusM', 50))::text, false);
select set_config('t.a2', id::text, false) from public.mission_assignments where mission_id = t.v('m2');
select t.ok((select status from public.mission_assignments where id = t.v('a2')) = 'accepted', 'own mission starts accepted');
select t.fails($$select public.submit_completion(t.v('a2'), '{"lat":52.52,"lng":13.405,"accuracy":10}')$$, 'vom Ziel entfernt');
select t.fails($$select public.submit_completion(t.v('a2'), '{"requestManual":true}')$$, 'Foto');
select t.ok((public.submit_completion(t.v('a2'), '{"lat":52.5166,"lng":13.3779,"accuracy":30}'))->>'xp' = '200', 'GPS check-in within radius + accuracy → 200 XP');
select t.ok((select xp from public.player_skills where user_id = t.v('a') and skill = 'exploration') = 100, 'XP split across skills');

-- daily self cap: 600 XP. A has 200 self XP today.
do $$
declare i int; mid uuid; aid uuid; r jsonb; total int := 0;
begin
  for i in 1..3 loop
    mid := public.create_mission(jsonb_build_object('title', 'Grind ' || i, 'difficulty', 'hard', 'recipientIds', jsonb_build_array(t.v('a'))));
    select id into aid from public.mission_assignments where mission_id = mid;
    r := public.submit_completion(aid);
    total := total + (r->>'xp')::int;
  end loop;
  perform t.ok(total = 400, 'self cap limits farming (got ' || total || ' of 600 XP)');
end $$;

-- ------------------------------------------------------------- co-op joint mission
select set_config('t.m3', public.create_mission(jsonb_build_object('title', 'Gemeinsam kochen', 'type', 'coop', 'difficulty', 'normal',
  'skills', jsonb_build_array('creativity'), 'recipientIds', jsonb_build_array(t.v('a'), t.v('b')), 'completionMethod', 'joint'))::text, false);
select set_config('t.a3a', id::text, false) from public.mission_assignments where mission_id = t.v('m3') and assignee_id = t.v('a');
select t.ok((public.submit_completion(t.v('a3a')))->>'status' = 'awaiting_confirmation', 'joint: A waits for B');
select set_config('request.jwt.claim.sub', current_setting('t.b'), false);
select set_config('t.a3b', id::text, false) from public.mission_assignments where mission_id = t.v('m3') and assignee_id = t.v('b');
select public.respond_mission(t.v('a3b'), 'accept');
select t.ok((public.submit_completion(t.v('a3b')))->>'bond' = '15', 'joint: both done → co-op bond ×1.5');
select t.ok((select status from public.mission_assignments where id = t.v('a3a')) = 'completed', 'joint: A completed too');
select t.ok((select bond_points from public.connections where id = t.v('conn')) = 25, 'bond now 25');

-- ------------------------------------------------------------- decline without penalty
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select set_config('t.m4', public.create_mission(jsonb_build_object('title', 'Fenster putzen', 'difficulty', 'easy', 'recipientIds', jsonb_build_array(t.v('b'))))::text, false);
select set_config('request.jwt.claim.sub', current_setting('t.b'), false);
select set_config('t.a4', id::text, false) from public.mission_assignments where mission_id = t.v('m4');
select t.ok(public.respond_mission(t.v('a4'), 'negotiate', 'Lieber am Wochenende?') = 'available', 'negotiate keeps it open');
select t.ok(public.respond_mission(t.v('a4'), 'postpone', null, now() + interval '1 day') = 'scheduled', 'postpone → scheduled');
select t.ok(public.respond_mission(t.v('a4'), 'decline', 'Diesmal nicht') = 'declined', 'decline');
select t.ok((select bond_points from public.connections where id = t.v('conn')) = 25, 'declining never removes bond');

-- ------------------------------------------------------------- peer cap
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
do $$
declare i int; mid uuid; ids uuid[] := '{}';
begin
  for i in 1..9 loop
    mid := public.create_mission(jsonb_build_object('title', 'Mini ' || i, 'difficulty', 'mini', 'recipientIds', jsonb_build_array(t.v('b'))));
    ids := ids || mid;
  end loop;
  perform set_config('t.minis', array_to_string(ids, ','), false);
end $$;
select set_config('request.jwt.claim.sub', current_setting('t.b'), false);
do $$
declare mid text; aid uuid; r jsonb; capped int := 0;
begin
  foreach mid in array string_to_array(current_setting('t.minis'), ',') loop
    select id into aid from public.mission_assignments where mission_id = mid::uuid;
    perform public.respond_mission(aid, 'accept');
    r := public.submit_completion(aid);
    if (r->>'capped')::boolean then capped := capped + 1; end if;
  end loop;
  -- B already has 2 rewarded missions from A today (m1, m3) → 6 more allowed, 3 capped
  perform t.ok(capped = 3, 'peer cap per creator/day (capped ' || capped || ')');
end $$;

-- ------------------------------------------------------------- quests
insert into public.recurring_quests (title, difficulty, skills, frequency) values ('20 Seiten lesen', 'easy', '{knowledge}', 'daily');
select t.fails($$insert into public.recurring_quests (title, difficulty, frequency) values ('Marathon', 'legendary', 'daily')$$, 'höchstens');
select t.fails($$insert into public.recurring_quests (owner_id, title, difficulty, frequency) values (t.v('a'), 'fremd', 'easy', 'daily')$$, 'row-level security');
select t.ok((public.complete_quest((select id from public.recurring_quests where title = '20 Seiten lesen')))->>'xp' = '50', 'daily quest → 50 XP');
select t.fails($$select public.complete_quest((select id from public.recurring_quests where title = '20 Seiten lesen'))$$, 'bereits erledigt');
insert into public.recurring_quests (title, difficulty, frequency, value_target, value_unit) values ('Spazieren', 'mini', 'flex', 1000, 'Schritte');
select t.fails($$select public.complete_quest((select id from public.recurring_quests where title = 'Spazieren'), 400)$$, 'Ziel');
select t.ok((public.complete_quest((select id from public.recurring_quests where title = 'Spazieren'), 1200))->>'xp' = '20', 'value quest with manual steps');

-- ------------------------------------------------------------- chat
select set_config('t.conv', public.open_dm(t.v('a'))::text, false);
insert into public.messages (conversation_id, sender_id, kind, body) values (t.v('conv'), t.v('b'), 'text', 'Bin unterwegs 🌴');
insert into public.messages (conversation_id, sender_id, kind, lat, lng) values (t.v('conv'), t.v('b'), 'location', 52.5, 13.4);
select t.fails($$insert into public.messages (conversation_id, sender_id, kind, body) values (t.v('conv'), t.v('a'), 'text', 'spoof')$$, 'row-level security');
update public.conversation_members set last_read_at = now() where conversation_id = t.v('conv') and user_id = t.v('b');
select set_config('request.jwt.claim.sub', current_setting('t.c'), false);
select t.fails($$insert into public.messages (conversation_id, sender_id, kind, body) values (t.v('conv'), t.v('c'), 'text', 'hi')$$, 'row-level security');

-- ------------------------------------------------------------- expiry
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select set_config('t.m5', public.create_mission(jsonb_build_object('title', 'Schnell!', 'difficulty', 'easy', 'recipientIds', jsonb_build_array(t.v('b')), 'deadline', now() + interval '1 second'))::text, false);
select pg_sleep(1.2);
select public.touch_world();
select t.ok((select status from public.mission_assignments where mission_id = t.v('m5')) = 'expired', 'overdue missions expire');

-- ------------------------------------------------------------- scheduled missions
select set_config('t.m6', public.create_mission(jsonb_build_object('title', 'Später', 'difficulty', 'easy', 'recipientIds', jsonb_build_array(t.v('b')), 'startsAt', now() + interval '1 second'))::text, false);
select t.ok((select status from public.missions where id = t.v('m6')) = 'scheduled', 'future start → scheduled');
select pg_sleep(1.2);
select set_config('request.jwt.claim.sub', current_setting('t.b'), false);
select public.touch_world();
select t.ok((select status from public.mission_assignments where mission_id = t.v('m6')) = 'available', 'scheduled mission becomes available');

-- ------------------------------------------------------------- block & privacy
select public.block_user(t.v('a'));
select t.ok((select count(*) from public.profiles where id = t.v('a')) = 0, 'blocked player hidden');
select t.fails($$insert into public.messages (conversation_id, sender_id, kind, body) values (t.v('conv'), t.v('b'), 'text', 'hi')$$, 'row-level security');
select t.ok((select status from public.mission_assignments where mission_id = t.v('m6')) = 'cancelled', 'open missions cancelled on block');
select t.ok((public.export_my_data())->'profile'->>'player_name' = 'Bea', 'data export');
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select t.ok((select count(*) from public.connections) = 0, 'blocked party does not see the block row');
select public.delete_my_account();
reset role;
select t.ok((select count(*) from public.profiles where id = t.v('a')) = 0, 'account deletion cascades');
\echo '✓ all gameplay-loop tests passed'

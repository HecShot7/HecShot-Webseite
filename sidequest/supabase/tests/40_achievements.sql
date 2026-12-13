-- Achievements: granted by the server from real progress, exactly once, titles only when earned.
\set ON_ERROR_STOP 1
set client_min_messages = notice;

insert into auth.users (id, email) values ('e7e7e7e7-0000-0000-0000-000000000008', 'h@test');
select set_config('t.h', 'e7e7e7e7-0000-0000-0000-000000000008', false);

set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.h'), false);
update public.profiles set player_name = 'Hana', onboarded = true where id = t.v('h');
select t.ok((select count(*) from public.player_achievements) = 0, 'fresh player has no achievements');

-- cannot grant or fake anything
select t.fails($$insert into public.player_achievements (user_id, achievement_id) values (t.v('h'), 'mythos')$$, 'permission denied');
select t.fails($$select public.check_achievements(t.v('h'))$$, 'permission denied');
select t.fails($$update public.profiles set title = 'mythos' where id = t.v('h')$$, 'noch nicht freigeschaltet');

-- first self mission → "Erster Job" + 25 Credits, once
select set_config('t.m', public.create_mission(jsonb_build_object('title', 'Joggen', 'difficulty', 'easy', 'skills', jsonb_build_array('fitness'), 'recipientIds', jsonb_build_array(t.v('h'))))::text, false);
select set_config('t.as', id::text, false) from public.mission_assignments where mission_id = t.v('m');
select public.submit_completion(t.v('as'));
select t.ok(exists (select 1 from public.player_achievements where user_id = t.v('h') and achievement_id = 'first-job'), 'first mission unlocks Erster Job');
select t.ok((select count(*) from public.credit_transactions where user_id = t.v('h') and source_type = 'achievement' and reason = 'Erfolg: Erster Job') = 1, 'reward booked once');
select t.ok((select count(*) from public.notifications where user_id = t.v('h') and type = 'achievement' and payload->>'achievement_id' = 'first-job') = 1, 'one notification');
select t.ok((public.my_achievement_stats()->>'missions')::int = 1, 'stats come from the server');

-- a second mission does not grant it again
select set_config('t.m2', public.create_mission(jsonb_build_object('title', 'Lesen', 'difficulty', 'easy', 'recipientIds', jsonb_build_array(t.v('h'))))::text, false);
select public.submit_completion((select id from public.mission_assignments where mission_id = t.v('m2')));
select t.ok((select count(*) from public.player_achievements where user_id = t.v('h') and achievement_id = 'first-job') = 1, 'no double unlock');

-- saving places alone proves nothing; a GPS check-in on a rewarded mission does
insert into public.saved_locations (kind, name, lat, lng) select 'favorite', 'Park ' || g, 48.47, 7.94 from generate_series(1, 30) g;
select t.ok(not exists (select 1 from public.player_achievements where user_id = t.v('h') and achievement_id = 'pin-drop'), 'saved places do not unlock exploration');
select set_config('t.mg', public.create_mission(jsonb_build_object('title', 'Zum Zwinger', 'difficulty', 'easy', 'recipientIds', jsonb_build_array(t.v('h')),
  'completionMethod', 'gps', 'lat', 48.4703, 'lng', 7.9431, 'radiusM', 100))::text, false);
select public.submit_completion((select id from public.mission_assignments where mission_id = t.v('mg')), '{"lat":48.4705,"lng":7.9433,"accuracy":10}');
select t.ok(exists (select 1 from public.player_achievements where user_id = t.v('h') and achievement_id = 'pin-drop'), 'GPS check-in → Revier markiert');
select t.ok((public.my_achievement_stats()->>'explored')::int = 1, 'one explored spot');

-- farming attempt: scripted mini missions. Only 5 self missions a day are rewarded, only those count.
do $$
declare i int; mid uuid; total int := 0; r jsonb;
begin
  for i in 1..20 loop
    mid := public.create_mission(jsonb_build_object('title', 'Farm ' || i, 'difficulty', 'mini', 'recipientIds', jsonb_build_array(t.v('h'))));
    r := public.submit_completion((select id from public.mission_assignments where mission_id = mid));
    total := total + (r->>'xp')::int;
  end loop;
  perform t.ok(total = 2 * 20, 'only 2 more of 20 farm missions rewarded (got ' || total || ' XP)');
end $$;
select t.ok((select missions_completed from public.profiles where id = t.v('h')) = 5, 'counter moved only for rewarded missions');
select t.ok(not exists (select 1 from public.player_achievements where user_id = t.v('h') and achievement_id = 'hustler'), 'no Macher from farming');
-- spam brake: 40 new missions per day
do $$
declare i int;
begin
  for i in 1..17 loop
    perform public.create_mission(jsonb_build_object('title', 'Spam ' || i, 'difficulty', 'mini', 'recipientIds', jsonb_build_array(t.v('h'))));
  end loop;
end $$;
select t.fails($$select public.create_mission(jsonb_build_object('title', 'Zu viel', 'difficulty', 'mini', 'recipientIds', jsonb_build_array(t.v('h'))))$$, 'Tageslimit');

-- quest
insert into public.recurring_quests (title, difficulty, frequency) values ('Wasser trinken', 'mini', 'daily');
select public.complete_quest((select id from public.recurring_quests where title = 'Wasser trinken'));
select t.ok(exists (select 1 from public.player_achievements where user_id = t.v('h') and achievement_id = 'routine'), 'first quest → Routine');

-- 10 rewarded missions (set as the system, earning them honestly takes days) → Macher + title
reset role;
update public.profiles set missions_completed = 10 where id = t.v('h');
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.h'), false);
select t.ok(exists (select 1 from public.player_achievements where user_id = t.v('h') and achievement_id = 'hustler'), '10 missions → Macher');
update public.profiles set title = 'hustler' where id = t.v('h');
select t.ok((select title from public.profiles where id = t.v('h')) = 'hustler', 'earned title can be worn');
select t.fails($$update public.profiles set title = 'first-job' where id = t.v('h')$$, 'noch nicht freigeschaltet');
select t.fails($$update public.profiles set title = 'kingpin' where id = t.v('h')$$, 'noch nicht freigeschaltet');
update public.profiles set title = null where id = t.v('h');

-- credits = achievement rewards + mission/quest rewards, nothing else
select t.ok((select credits from public.profiles where id = t.v('h')) =
  (select sum(amount) from public.credit_transactions where user_id = t.v('h')), 'balance matches the ledger');
-- others' achievements stay private
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
select t.ok((select count(*) from public.player_achievements where user_id = t.v('h')) = 0, 'achievements are private');
reset role;
\echo '✓ all achievement tests passed'

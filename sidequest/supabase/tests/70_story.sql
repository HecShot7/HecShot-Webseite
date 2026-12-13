-- Story campaign: acts only close with real progress, in order, rewarded exactly once. Territory is private.
\set ON_ERROR_STOP 1
set client_min_messages = notice;

insert into auth.users (id, email) values
  ('f8f8f8f8-0000-0000-0000-00000000000b', 'story@test'),
  ('f9f9f9f9-0000-0000-0000-00000000000c', 'friend@test');
select set_config('t.s', 'f8f8f8f8-0000-0000-0000-00000000000b', false),
       set_config('t.f', 'f9f9f9f9-0000-0000-0000-00000000000c', false);
select set_config('t.code_f', invite_code, false) from public.profiles where id = t.v('f');

set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.f'), false);
update public.profiles set player_name = 'Freundin', onboarded = true where id = t.v('f');
select set_config('request.jwt.claim.sub', current_setting('t.s'), false);
update public.profiles set player_name = 'Sam', onboarded = true where id = t.v('s');

-- nothing done yet
select t.fails($$select public.claim_story_act(1)$$, 'noch nicht geschafft');
select t.fails($$select public.claim_story_act(2)$$, 'vorherigen Akt');
select t.fails($$insert into public.player_story (user_id, act) values (t.v('s'), 1)$$, 'permission denied');
select t.ok(public.my_territory() = '[]'::jsonb, 'no territory yet');

-- act 1: a mission with a GPS check-in, plus a crew member
select set_config('t.m', public.create_mission(jsonb_build_object('title', 'Zum Marktplatz', 'difficulty', 'easy', 'recipientIds', jsonb_build_array(t.v('s')),
  'completionMethod', 'gps', 'lat', 48.4731, 'lng', 7.9442, 'radiusM', 100))::text, false);
select public.submit_completion((select id from public.mission_assignments where mission_id = t.v('m')), '{"lat":48.4732,"lng":7.9443,"accuracy":8}');
select t.fails($$select public.claim_story_act(1)$$, 'noch nicht geschafft');
select public.request_connection(current_setting('t.code_f'));
select set_config('request.jwt.claim.sub', current_setting('t.f'), false);
select public.respond_connection((select id from public.connections limit 1), true);
select set_config('request.jwt.claim.sub', current_setting('t.s'), false);

select set_config('t.cr', credits::text, false) from public.profiles where id = t.v('s');
select t.ok((public.claim_story_act(1)->>'credits')::int = 150, 'act 1 closed with real progress');
select t.ok((public.claim_story_act(1)->>'alreadyClaimed')::boolean, 'second claim is a no-op');
select t.ok((select credits from public.profiles where id = t.v('s')) = current_setting('t.cr')::bigint + 150, 'credits booked once');
select t.ok((select count(*) from public.xp_transactions where user_id = t.v('s') and source_type = 'story') = 1, 'xp booked once');
select t.fails($$select public.claim_story_act(2)$$, 'noch nicht geschafft');
select t.fails($$select public.claim_story_act(3)$$, 'vorherigen Akt');
select t.fails($$select public.claim_story_act(99)$$, 'Unbekannter Akt');

-- territory: own block only
select t.ok(jsonb_array_length(public.my_territory()) = 1, 'one block uncovered');
select t.ok((public.my_territory()->0->>0)::int = round(48.4732 / 0.002), 'block index from the check-in');
select set_config('request.jwt.claim.sub', current_setting('t.f'), false);
select t.ok(public.my_territory() = '[]'::jsonb, 'a friend does not see my blocks');
select t.ok((select count(*) from public.player_story) = 0, 'a friend does not see my story');
select set_config('request.jwt.claim.sub', current_setting('t.s'), false);
select t.ok(jsonb_array_length(public.export_my_data()->'story') = 1, 'story is part of the export');
reset role;
\echo '✓ story: in order, real progress only, rewarded once; territory private'

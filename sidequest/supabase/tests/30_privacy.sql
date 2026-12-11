-- Privacy settings: hidden players cannot be found by code, mission inbox can be closed.
\set ON_ERROR_STOP 1
set client_min_messages = notice;

insert into auth.users (id, email) values
  ('f1f1f1f1-0000-0000-0000-000000000006', 'f@test'),
  ('a9a9a9a9-0000-0000-0000-000000000007', 'g@test');
select set_config('t.f', 'f1f1f1f1-0000-0000-0000-000000000006', false),
       set_config('t.g', 'a9a9a9a9-0000-0000-0000-000000000007', false);
select set_config('t.code_f', invite_code, false) from public.profiles where id = t.v('f');
select set_config('t.code_g', invite_code, false) from public.profiles where id = t.v('g');

set role authenticated;
-- F hides from code search
select set_config('request.jwt.claim.sub', current_setting('t.f'), false);
update public.profiles set player_name = 'Fynn', onboarded = true where id = t.v('f');
update public.user_settings set discoverable = false where user_id = t.v('f');
select set_config('request.jwt.claim.sub', current_setting('t.g'), false);
update public.profiles set player_name = 'Gia', onboarded = true where id = t.v('g');
select t.fails(format($$select public.request_connection(%L)$$, current_setting('t.code_f')), 'Code ungültig');
select t.ok((select count(*) from public.connections) = 0, 'hidden player got no request');

-- F can still reach out; G accepts
select set_config('request.jwt.claim.sub', current_setting('t.f'), false);
select public.request_connection(current_setting('t.code_g'));
select set_config('request.jwt.claim.sub', current_setting('t.g'), false);
select public.request_connection(current_setting('t.code_f'));
select t.ok((select status from public.connections limit 1) = 'accepted', 'hidden player can connect actively');

-- G closes the mission inbox: F cannot send, G's own missions still work
update public.user_settings set accept_missions = false where user_id = t.v('g');
select set_config('request.jwt.claim.sub', current_setting('t.f'), false);
select t.fails(format($$select public.create_mission(jsonb_build_object('title','Pizza','difficulty','easy','recipientIds', jsonb_build_array(%L)))$$, current_setting('t.g')), 'nimmt gerade keine Missionen an');
select set_config('request.jwt.claim.sub', current_setting('t.g'), false);
select t.ok(public.create_mission(jsonb_build_object('title','Selbst','difficulty','easy','recipientIds', jsonb_build_array(t.v('g')))) is not null, 'own missions still work');
reset role;
\echo '✓ all privacy tests passed'

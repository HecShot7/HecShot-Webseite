-- Weekly crew coup: shared goal, only rewarded completions count, claim once, must contribute.
\set ON_ERROR_STOP 1
set client_min_messages = notice;

insert into auth.users (id, email) values
  ('a1a1a1a1-0000-0000-0000-00000000000d', 'coup1@test'),
  ('a2a2a2a2-0000-0000-0000-00000000000e', 'coup2@test');
select set_config('t.c1', 'a1a1a1a1-0000-0000-0000-00000000000d', false),
       set_config('t.c2', 'a2a2a2a2-0000-0000-0000-00000000000e', false);
select set_config('t.code2', invite_code, false) from public.profiles where id = t.v('c2');
-- a generous cap so the test can do several self missions a day
update public.game_config set value = jsonb_set(value, '{caps,selfMissionsPerDay}', '20') where key = 'balance';
update public.game_config set value = jsonb_set(value, '{caps,selfXpPerDay}', '5000') where key = 'balance';

create function t.selfdone(n int) returns void language plpgsql as $$
declare m uuid;
begin
  for i in 1..n loop
    m := public.create_mission(jsonb_build_object('title', 'Job ' || i, 'difficulty', 'easy', 'recipientIds', jsonb_build_array(current_setting('request.jwt.claim.sub')::uuid)));
    perform public.submit_completion((select id from public.mission_assignments where mission_id = m));
  end loop;
end $$;
grant execute on function t.selfdone(int) to authenticated;

set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.c2'), false);
update public.profiles set player_name = 'Zwei', onboarded = true where id = t.v('c2');
select set_config('request.jwt.claim.sub', current_setting('t.c1'), false);
update public.profiles set player_name = 'Eins', onboarded = true where id = t.v('c1');

select t.ok((public.my_coup()->>'goal')::int = 4 and (public.my_coup()->>'total')::int = 0, 'solo: goal 4, nothing done');
select t.fails($$select public.claim_crew_coup()$$, 'mindestens eine Mission');
select t.fails($$select public.coup_state(t.v('c2'))$$, 'permission denied');

-- crew of two → goal 7
select public.request_connection(current_setting('t.code2'));
select set_config('request.jwt.claim.sub', current_setting('t.c2'), false);
select public.respond_connection((select id from public.connections limit 1), true);
select t.ok((public.my_coup()->>'goal')::int = 7 and (public.my_coup()->>'crew')::int = 1, 'crew of 1 → goal 7');

-- partner does 6 self missions
select t.selfdone(6);
select t.ok((public.my_coup()->>'total')::int = 6, 'partner contributed 6');

select set_config('request.jwt.claim.sub', current_setting('t.c1'), false);
select t.ok((public.my_coup()->>'total')::int = 6 and (public.my_coup()->>'mine')::int = 0, 'shared total visible, own share 0');
select t.fails($$select public.claim_crew_coup()$$, 'mindestens eine Mission');
select t.selfdone(1);
select set_config('t.cr', credits::text, false) from public.profiles where id = t.v('c1');
select t.ok((public.claim_crew_coup()->>'credits')::int = 110, 'coup claimed: 80 + 30 per crew member');
select t.ok((public.claim_crew_coup()->>'alreadyClaimed')::boolean, 'second claim is a no-op');
select t.ok((select credits from public.profiles where id = t.v('c1')) = current_setting('t.cr')::bigint + 110, 'credits booked once');
select t.ok((public.my_coup()->>'claimed')::boolean, 'state says claimed');
select t.fails($$insert into public.crew_coups (user_id, week, goal, total) values (t.v('c1'), '2020-01-06', 1, 1)$$, 'permission denied');

-- partner can claim too
select set_config('request.jwt.claim.sub', current_setting('t.c2'), false);
select t.ok((public.claim_crew_coup()->>'xp')::int = 80, 'partner claims as well');
select t.ok((select count(*) from public.crew_coups) = 1, 'only own coups visible');
select t.ok(jsonb_array_length(public.export_my_data()->'crewCoups') = 1, 'coup is part of the export');
reset role;
\echo '✓ crew coup: shared goal, contribution required, rewarded once'

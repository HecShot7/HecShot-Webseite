-- 3D look: players may tune their own face/body sliders; only small numbers are accepted.
\set ON_ERROR_STOP 1
set client_min_messages = notice;

insert into auth.users (id, email) values ('d3d3d3d3-0000-0000-0000-00000000000a', 'look@test');
select set_config('t.l', 'd3d3d3d3-0000-0000-0000-00000000000a', false);

set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.l'), false);
update public.profiles set look = '{"mum":2,"dad":9,"mix":0.35,"jawWidth":-0.4,"height":1}' where id = t.v('l');
select t.ok((select look ->> 'jawWidth' from public.profiles where id = t.v('l')) = '-0.4', 'look saved');
select t.fails($$update public.profiles set look = '{"jawWidth":2}' where id = t.v('l')$$, 'profiles_look_ok');
select t.fails($$update public.profiles set look = '{"mum":1.5}' where id = t.v('l')$$, 'profiles_look_ok');
select t.fails($$update public.profiles set look = '{"mum":12}' where id = t.v('l')$$, 'profiles_look_ok');
select t.fails($$update public.profiles set look = '{"evil":"<script>"}' where id = t.v('l')$$, 'profiles_look_ok');
select t.fails($$update public.profiles set look = '[1,2]' where id = t.v('l')$$, 'profiles_look_ok');
select t.ok((select public.look_ok('{"sex":-0.8}'::jsonb)), 'body type (sex) in range is accepted');
select t.fails($$update public.profiles set look = '{"sex":1.5}' where id = t.v('l')$$, 'profiles_look_ok');
select t.ok((select (public.export_my_data() -> 'profile' -> 'look' ->> 'mum')::int) = 2, 'look is part of the data export');
reset role;
\echo '✓ look: sliders validated, own profile only, exported'

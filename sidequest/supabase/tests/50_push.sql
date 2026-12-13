-- Web Push: the server decides what reaches the lock screen (settings, quiet hours,
-- muted chats, blocks), queues it, and only the dispatcher may read the queue.
\set ON_ERROR_STOP 1
set client_min_messages = notice;

insert into auth.users (id, email) values
  ('b1b1b1b1-0000-0000-0000-000000000008', 'h@test'),
  ('c2c2c2c2-0000-0000-0000-000000000009', 'i@test');
select set_config('t.h', 'b1b1b1b1-0000-0000-0000-000000000008', false),
       set_config('t.i', 'c2c2c2c2-0000-0000-0000-000000000009', false);
select set_config('t.code_i', invite_code, false) from public.profiles where id = t.v('i');
create function t.queued(u uuid) returns bigint language sql security definer as
  $$ select count(*) from public.push_outbox where user_id = u $$;
grant execute on function t.queued(uuid) to authenticated;

set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.i'), false);
update public.profiles set player_name = 'Ina', onboarded = true where id = t.v('i');
select set_config('request.jwt.claim.sub', current_setting('t.h'), false);
update public.profiles set player_name = 'Hanno', onboarded = true where id = t.v('h');

-- no device yet: nothing is queued
select public.request_connection(current_setting('t.code_i'));
select t.ok(t.queued(t.v('h')) = 0 and t.queued(t.v('i')) = 0, 'no devices → no pushes');

select public.register_push('https://push.example.com/h1', repeat('k', 87), repeat('a', 22), 'iPhone');
select t.fails($$select public.register_push('http://insecure.example.com/x', repeat('k', 87), repeat('a', 22))$$, 'check');
select t.ok((select count(*) from public.push_subscriptions) = 1, 'own device visible');

-- I accepts → H gets "Crew erweitert" linking to the crew tab
select set_config('request.jwt.claim.sub', current_setting('t.i'), false);
select public.respond_connection((select id from public.connections limit 1), true);
select t.ok((select count(*) from public.push_subscriptions) = 0, 'other players'' devices are invisible');
select t.fails($$select * from public.push_outbox$$, 'permission denied');
select t.fails($$select public.claim_push_batch(10)$$, 'permission denied');
select t.fails($$select public.push_enqueue(t.v('i'), null, 'x', 'y', '#/', 'x')$$, 'permission denied');
reset role;
select t.ok(exists (select 1 from public.push_outbox where user_id = t.v('h') and tag = 'connection_accepted' and url = '#/crew'), 'connection push links to crew');
select set_config('t.base', t.queued(t.v('h'))::text, false);

-- chat message from I → H, with sender name and deep link
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.i'), false);
select set_config('t.conv', public.open_dm(t.v('h'))::text, false);
insert into public.messages (conversation_id, sender_id, kind, body) values (t.v('conv'), t.v('i'), 'text', 'Bock auf Kino?');
reset role;
select t.ok((select count(*) from public.push_outbox where user_id = t.v('h') and title = 'Ina' and body = 'Bock auf Kino?'
             and url = '#/chat/' || current_setting('t.conv')) = 1, 'message push with sender and link');
select t.ok(t.queued(t.v('i')) = 0, 'sender gets no push');

-- muted chat, message switch, quiet hours: nothing new
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.h'), false);
update public.conversation_members set muted = true where conversation_id = t.v('conv') and user_id = t.v('h');
select set_config('request.jwt.claim.sub', current_setting('t.i'), false);
insert into public.messages (conversation_id, sender_id, kind, body) values (t.v('conv'), t.v('i'), 'text', 'Hallo?');
select t.ok(t.queued(t.v('h')) = current_setting('t.base')::int + 1, 'muted chat → no push');
select set_config('request.jwt.claim.sub', current_setting('t.h'), false);
update public.conversation_members set muted = false where conversation_id = t.v('conv') and user_id = t.v('h');
update public.user_settings set notification_prefs = notification_prefs || '{"message": false}' where user_id = t.v('h');
select set_config('request.jwt.claim.sub', current_setting('t.i'), false);
insert into public.messages (conversation_id, sender_id, kind, body) values (t.v('conv'), t.v('i'), 'text', 'Bild?');
select t.ok(t.queued(t.v('h')) = current_setting('t.base')::int + 1, 'message pushes switched off → no push');
select set_config('request.jwt.claim.sub', current_setting('t.h'), false);
update public.user_settings set notification_prefs = notification_prefs || '{"message": true}',
  quiet_start = ((now() at time zone 'Europe/Berlin') - interval '1 hour')::time,
  quiet_end = ((now() at time zone 'Europe/Berlin') + interval '1 hour')::time
  where user_id = t.v('h');
select set_config('request.jwt.claim.sub', current_setting('t.i'), false);
insert into public.messages (conversation_id, sender_id, kind, body) values (t.v('conv'), t.v('i'), 'text', 'Nachts');
select t.ok(t.queued(t.v('h')) = current_setting('t.base')::int + 1, 'quiet hours → no push');
select set_config('request.jwt.claim.sub', current_setting('t.h'), false);
update public.user_settings set quiet_start = null, quiet_end = null where user_id = t.v('h');

-- blocked sender: no push even with everything on
select public.block_user(t.v('i'));
select set_config('request.jwt.claim.sub', current_setting('t.i'), false);
select t.ok(t.queued(t.v('h')) = current_setting('t.base')::int + 1, 'block in place');
reset role;
insert into public.messages (conversation_id, sender_id, kind, body) values (t.v('conv'), t.v('i'), 'text', 'Geblockt');
select t.ok(t.queued(t.v('h')) = current_setting('t.base')::int + 1, 'blocked sender → no push');

-- test push, with a short cooldown
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.h'), false);
select t.ok(public.send_test_push() = 1, 'test push to one device');
select t.fails($$select public.send_test_push()$$, 'warte kurz');
select set_config('request.jwt.claim.sub', current_setting('t.i'), false);
select t.fails($$select public.send_test_push()$$, 'kein Gerät');
select set_config('request.jwt.claim.sub', current_setting('t.h'), false);
select t.ok((public.export_my_data() -> 'pushDevices' -> 0 ->> 'device') = 'iPhone', 'export lists push devices');
reset role;

-- dispatcher: claims each push once, then forgets devices the push service dropped
grant usage on schema t to service_role; grant execute on all functions in schema t to service_role;
set role service_role;
select set_config('t.batch', public.claim_push_batch(100)::text, false);
select t.ok(jsonb_array_length(current_setting('t.batch')::jsonb) = current_setting('t.base')::int + 2, 'every queued push claimed');
select t.ok(current_setting('t.batch')::jsonb -> 0 -> 'devices' -> 0 ->> 'endpoint' = 'https://push.example.com/h1', 'batch carries the device');
select t.ok(jsonb_array_length(public.claim_push_batch(100)) = 0, 'claimed pushes are not handed out twice');
select public.finish_push_batch(array(select (e ->> 'id')::uuid from jsonb_array_elements(current_setting('t.batch')::jsonb) e),
                                array['https://push.example.com/h1']);
reset role;
select t.ok((select count(*) from public.push_outbox where sent_at is null) = 0, 'all marked sent');
select t.ok((select count(*) from public.push_subscriptions) = 0, 'gone device removed');

-- a device follows whoever signed in on it last
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.h'), false);
select public.register_push('https://push.example.com/shared', repeat('k', 87), repeat('a', 22));
select set_config('request.jwt.claim.sub', current_setting('t.i'), false);
select public.register_push('https://push.example.com/shared', repeat('j', 87), repeat('b', 22));
reset role;
select t.ok((select user_id from public.push_subscriptions where endpoint = 'https://push.example.com/shared') = t.v('i'), 'shared device moved to the new account');
\echo '✓ all push tests passed'

-- OSM cache: service role only, per-player rate limit
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.h'), false);
select t.fails($$select * from public.osm_cache$$, 'permission denied');
select t.fails($$select public.osm_rate_ok(t.v('h'))$$, 'permission denied');
reset role;
set role service_role;
select t.ok(public.osm_rate_ok(t.v('h'), 3, 100) and public.osm_rate_ok(t.v('h'), 3, 100) and public.osm_rate_ok(t.v('h'), 3, 100), 'three lookups allowed');
select t.ok(not public.osm_rate_ok(t.v('h'), 3, 100), 'fourth lookup in a minute refused');
select t.ok(public.osm_rate_ok(t.v('i'), 3, 100), 'limit is per player');
reset role;
\echo '✓ osm cache tests passed'

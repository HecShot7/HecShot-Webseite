-- =====================================================================
-- SIDEQUEST – Web Push
--
-- Devices register a push subscription. Whenever a notification or a chat
-- message is created, the database decides – server-side, from the user's
-- own settings (master switch, per-type switches, quiet hours, muted chats,
-- blocks) – whether it should also reach their lock screen, and queues it in
-- push_outbox. The edge function `push-dispatch` drains the queue and sends
-- Web Push messages signed with the VAPID key, which only lives in the
-- function's secrets. Payloads are end-to-end encrypted to the device by the
-- Web Push protocol. Nothing here is readable by clients except a user's own
-- subscriptions.
-- =====================================================================

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 40 and 200),
  auth text not null check (char_length(auth) between 10 and 100),
  device text not null default '' check (char_length(device) <= 80),
  created_at timestamptz not null default now(),
  last_sent_at timestamptz
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table public.push_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) <= 120),
  body text not null default '' check (char_length(body) <= 300),
  url text not null default '#/' check (url ~ '^#/'),
  tag text not null default 'sidequest',
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  attempts int not null default 0,
  sent_at timestamptz
);
create index push_outbox_pending_idx on public.push_outbox (created_at) where sent_at is null;

-- ---------------------------------------------------------------- decisions
-- Is a push of this kind wanted right now? (master switch, type switch, quiet hours)
create or replace function public.push_wanted(p_user uuid, p_pref text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare s public.user_settings; t time;
begin
  if not exists (select 1 from public.push_subscriptions where user_id = p_user) then return false; end if;
  select * into s from public.user_settings where user_id = p_user;
  if not found then return true; end if;
  if not s.notifications_enabled then return false; end if;
  if p_pref is not null and coalesce((s.notification_prefs ->> p_pref)::boolean, true) = false then return false; end if;
  if s.quiet_start is not null and s.quiet_end is not null and s.quiet_start <> s.quiet_end then
    t := (now() at time zone coalesce(nullif(s.timezone, ''), 'Europe/Berlin'))::time;
    if s.quiet_start < s.quiet_end then
      if t >= s.quiet_start and t < s.quiet_end then return false; end if;
    elsif t >= s.quiet_start or t < s.quiet_end then  -- e.g. 22:00 – 07:00
      return false;
    end if;
  end if;
  return true;
end $$;

-- Wake the dispatcher right away when the project is wired up (pg_net + vault
-- secrets `push_dispatch_url` and `push_dispatch_secret`). Without them the
-- queue is drained by the scheduled run of the function instead.
create or replace function public.push_kick() returns void
language plpgsql security definer set search_path = public as $$
declare v_url text; v_secret text;
begin
  if to_regnamespace('net') is null or to_regclass('vault.decrypted_secrets') is null then return; end if;
  execute $q$select max(decrypted_secret) filter (where name = 'push_dispatch_url'),
                    max(decrypted_secret) filter (where name = 'push_dispatch_secret')
             from vault.decrypted_secrets$q$ into v_url, v_secret;
  if v_url is null or v_secret is null then return; end if;
  execute 'select net.http_post(url := $1, headers := $2, body := $3)'
    using v_url, jsonb_build_object('content-type', 'application/json', 'x-push-secret', v_secret), '{}'::jsonb;
exception when others then
  -- a push must never break the game action that caused it
  raise warning 'push_kick failed: %', sqlerrm;
end $$;

create or replace function public.push_enqueue(p_user uuid, p_pref text, p_title text, p_body text, p_url text, p_tag text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.push_wanted(p_user, p_pref) then return; end if;
  insert into public.push_outbox (user_id, title, body, url, tag)
  values (p_user, left(p_title, 120), left(coalesce(p_body, ''), 300), coalesce(p_url, '#/'), coalesce(p_tag, 'sidequest'));
  perform public.push_kick();
end $$;

-- ---------------------------------------------------------------- sources
create or replace function public.push_on_notification() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_pref text; v_url text := '#/';
begin
  v_pref := case new.type
    when 'connection_request' then 'connection'
    when 'connection_accepted' then 'connection'
    when 'mission_complete' then 'mission_complete'
    else new.type end;
  if coalesce(new.payload ->> 'mission_id', new.payload ->> 'missionId') ~ '^[0-9a-f-]{36}$' then
    v_url := '#/mission/' || coalesce(new.payload ->> 'mission_id', new.payload ->> 'missionId');
  elsif new.type like 'connection%' or new.type = 'duo_level' then v_url := '#/crew';
  elsif new.type = 'achievement' then v_url := '#/erfolge';
  elsif new.type = 'level_up' then v_url := '#/player';
  end if;
  perform public.push_enqueue(new.user_id, v_pref, new.title, new.body, v_url, new.type);
  return null;
end $$;
create trigger notifications_push after insert on public.notifications
for each row execute function public.push_on_notification();

create or replace function public.push_on_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; v_sender text; v_body text;
begin
  if new.kind = 'system' or new.sender_id is null then return null; end if;
  select player_name into v_sender from public.profiles where id = new.sender_id;
  v_body := case new.kind
    when 'image' then 'hat ein Foto geschickt'
    when 'location' then 'hat einen Standort geteilt'
    when 'mission' then 'hat eine Mission geschickt'
    else left(new.body, 140) end;
  for r in
    select m.user_id from public.conversation_members m
    where m.conversation_id = new.conversation_id and m.user_id <> new.sender_id and not m.muted
      and not exists (select 1 from public.connections b
                      where b.status = 'blocked'
                        and ((b.requester_id = m.user_id and b.addressee_id = new.sender_id)
                          or (b.requester_id = new.sender_id and b.addressee_id = m.user_id)))
  loop
    perform public.push_enqueue(r.user_id, 'message', coalesce(v_sender, 'Neue Nachricht'), v_body,
                                '#/chat/' || new.conversation_id, 'chat-' || new.conversation_id);
  end loop;
  return null;
end $$;
create trigger messages_push after insert on public.messages
for each row execute function public.push_on_message();

-- ---------------------------------------------------------------- client API
create or replace function public.register_push(p_endpoint text, p_p256dh text, p_auth text, p_device text default '')
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if (select count(*) from public.push_subscriptions where user_id = auth.uid() and endpoint <> p_endpoint) >= 10 then
    raise exception 'Zu viele Geräte – entferne zuerst ein altes';
  end if;
  -- a device belongs to whoever signed in on it last
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, device)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(coalesce(p_device, ''), 80))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        device = excluded.device, created_at = now();
end $$;

create or replace function public.unregister_push(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- A test push to all of the caller's own devices (ignores type switches, keeps quiet hours off on purpose).
create or replace function public.send_test_push() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from public.push_outbox where user_id = auth.uid() and tag = 'test' and created_at > now() - interval '1 minute') then
    raise exception 'Gerade erst gesendet – warte kurz';
  end if;
  select count(*) into n from public.push_subscriptions where user_id = auth.uid();
  if n = 0 then raise exception 'Auf diesem Konto ist kein Gerät für Push angemeldet'; end if;
  insert into public.push_outbox (user_id, title, body, url, tag)
  values (auth.uid(), 'Funkcheck', 'Push ist eingerichtet. Wir melden uns, wenn was passiert.', '#/', 'test');
  perform public.push_kick();
  return n;
end $$;

-- ---------------------------------------------------------------- dispatcher API (service role only)
-- Claims up to p_limit queued pushes together with their target devices.
create or replace function public.claim_push_batch(p_limit int default 100)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  delete from public.push_outbox where created_at < now() - interval '2 days';
  with picked as (
    select id from public.push_outbox
    where sent_at is null and attempts < 5 and (claimed_at is null or claimed_at < now() - interval '2 minutes')
    order by created_at limit least(greatest(p_limit, 1), 500)
    for update skip locked
  ), claimed as (
    update public.push_outbox o set claimed_at = now(), attempts = o.attempts + 1
    from picked where o.id = picked.id
    returning o.*
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'title', c.title, 'body', c.body, 'url', c.url, 'tag', c.tag,
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]')
                from public.push_subscriptions s where s.user_id = c.user_id)
  )), '[]') into v from claimed c;
  return v;
end $$;

-- Marks pushes as sent and forgets devices the push service reported as gone (404/410).
create or replace function public.finish_push_batch(p_sent uuid[], p_gone text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.push_outbox set sent_at = now() where id = any(coalesce(p_sent, '{}'));
  update public.push_subscriptions s set last_sent_at = now()
    where s.user_id in (select user_id from public.push_outbox where id = any(coalesce(p_sent, '{}')));
  delete from public.push_subscriptions where endpoint = any(coalesce(p_gone, '{}'));
end $$;

-- ---------------------------------------------------------------- data export includes devices
create or replace function public.export_my_data() returns jsonb
language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'exportedAt', now(),
    'profile', (select to_jsonb(p) from public.profiles p where id = auth.uid()),
    'settings', (select to_jsonb(s) from public.user_settings s where user_id = auth.uid()),
    'connections', (select coalesce(jsonb_agg(c), '[]') from public.connections c where auth.uid() in (requester_id, addressee_id)),
    'missionsCreated', (select coalesce(jsonb_agg(m), '[]') from public.missions m where creator_id = auth.uid()),
    'assignments', (select coalesce(jsonb_agg(a), '[]') from public.mission_assignments a where assignee_id = auth.uid()),
    'completions', (select coalesce(jsonb_agg(c), '[]') from public.mission_completions c where user_id = auth.uid()),
    'quests', (select coalesce(jsonb_agg(q), '[]') from public.recurring_quests q where owner_id = auth.uid()),
    'questCompletions', (select coalesce(jsonb_agg(q), '[]') from public.quest_completions q where user_id = auth.uid()),
    'goals', (select coalesce(jsonb_agg(g), '[]') from public.goals g where owner_id = auth.uid()),
    'messagesSent', (select coalesce(jsonb_agg(m), '[]') from public.messages m where sender_id = auth.uid()),
    'skills', (select coalesce(jsonb_agg(s), '[]') from public.player_skills s where user_id = auth.uid()),
    'xpTransactions', (select coalesce(jsonb_agg(t), '[]') from public.xp_transactions t where user_id = auth.uid()),
    'creditTransactions', (select coalesce(jsonb_agg(t), '[]') from public.credit_transactions t where user_id = auth.uid()),
    'locations', (select coalesce(jsonb_agg(l), '[]') from public.saved_locations l where owner_id = auth.uid()),
    'notifications', (select coalesce(jsonb_agg(n), '[]') from public.notifications n where user_id = auth.uid()),
    'wardrobe', (select coalesce(jsonb_agg(i), '[]') from public.player_items i where user_id = auth.uid()),
    'achievements', (select coalesce(jsonb_agg(a), '[]') from public.player_achievements a where user_id = auth.uid()),
    'pushDevices', (select coalesce(jsonb_agg(jsonb_build_object('device', d.device, 'createdAt', d.created_at, 'lastSentAt', d.last_sent_at)), '[]')
                    from public.push_subscriptions d where user_id = auth.uid())
  )
$$;

-- ---------------------------------------------------------------- security
alter table public.push_subscriptions enable row level security;
alter table public.push_outbox enable row level security;
create policy "own push devices" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
revoke all on public.push_subscriptions, public.push_outbox from anon, authenticated;
grant select (id, device, created_at, last_sent_at, endpoint) on public.push_subscriptions to authenticated;

revoke execute on function public.push_wanted(uuid, text), public.push_kick(), public.push_enqueue(uuid, text, text, text, text, text),
  public.push_on_notification(), public.push_on_message(),
  public.claim_push_batch(int), public.finish_push_batch(uuid[], text[]) from public, anon, authenticated;
grant execute on function public.claim_push_batch(int), public.finish_push_batch(uuid[], text[]) to service_role;
revoke execute on function public.register_push(text, text, text, text), public.unregister_push(text),
  public.send_test_push(), public.export_my_data() from public, anon;
grant execute on function public.register_push(text, text, text, text), public.unregister_push(text),
  public.send_test_push(), public.export_my_data() to authenticated;

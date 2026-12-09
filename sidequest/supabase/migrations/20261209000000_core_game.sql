-- =====================================================================
-- SIDEQUEST – Phase 1 Core Game
-- Schema, Row Level Security, Storage policies and server-side game logic.
-- All rewards are calculated and granted exclusively inside SECURITY
-- DEFINER functions; clients cannot write XP, credits or bond directly.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Balancing config (single source of truth, editable without deploy)
-- ---------------------------------------------------------------------
create table public.game_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.game_config (key, value) values ('balance', '{
  "rewards": {
    "mini":      {"xp": 20,  "credits": 10,  "bond": 2},
    "easy":      {"xp": 50,  "credits": 25,  "bond": 5},
    "normal":    {"xp": 100, "credits": 50,  "bond": 10},
    "hard":      {"xp": 200, "credits": 100, "bond": 20},
    "epic":      {"xp": 400, "credits": 200, "bond": 40},
    "legendary": {"xp": 750, "credits": 375, "bond": 75}
  },
  "levelCurve": {"base": 100, "exponent": 1.25},
  "bondCurve":  {"base": 40,  "exponent": 1.2},
  "skillCurve": {"base": 60,  "exponent": 1.3},
  "ranks": [
    {"minLevel": 1,  "name": "Rookie"},
    {"minLevel": 5,  "name": "Hustler"},
    {"minLevel": 12, "name": "Rising Star"},
    {"minLevel": 20, "name": "High Roller"},
    {"minLevel": 30, "name": "Vice Legend"},
    {"minLevel": 50, "name": "Main Character"}
  ],
  "duoRanks": [
    {"minLevel": 1,  "name": "New Allies"},
    {"minLevel": 3,  "name": "Dynamic Duo"},
    {"minLevel": 6,  "name": "Partners in Crime"},
    {"minLevel": 10, "name": "Dream Team"},
    {"minLevel": 15, "name": "Unstoppable"}
  ],
  "caps": {
    "selfXpPerDay": 600,
    "peerMissionsPerCreatorPerDay": 8,
    "maxSelfDifficulty": "hard",
    "maxQuestDifficulty": "normal"
  },
  "coopBondMultiplier": 1.5,
  "gps": {"defaultRadius": 100, "minRadius": 25, "maxRadius": 2000, "maxAccuracyBonus": 50}
}'::jsonb);

create or replace function public.cfg() returns jsonb
language sql stable security definer set search_path = public as
$$ select value from public.game_config where key = 'balance' $$;

create or replace function public.difficulty_rank(d text) returns int
language sql immutable as
$$ select array_position(array['mini','easy','normal','hard','epic','legendary'], d) $$;

-- level from a total on a curve {base, exponent}
create or replace function public.curve_level(total bigint, curve jsonb) returns int
language plpgsql immutable as $$
declare
  lvl int := 1;
  rest bigint := greatest(total, 0);
  need bigint;
begin
  loop
    need := round((curve->>'base')::numeric * power(lvl, (curve->>'exponent')::numeric));
    exit when rest < need or lvl >= 999;
    rest := rest - need;
    lvl := lvl + 1;
  end loop;
  return lvl;
end $$;

create or replace function public.level_for_xp(xp bigint) returns int
language sql stable as $$ select public.curve_level(xp, public.cfg()->'levelCurve') $$;

create or replace function public.duo_level_for(bond bigint) returns int
language sql stable as $$ select public.curve_level(bond, public.cfg()->'bondCurve') $$;

create or replace function public.try_uuid(t text) returns uuid
language plpgsql immutable as $$
begin return t::uuid; exception when others then return null; end $$;

-- ---------------------------------------------------------------------
-- Profiles & settings
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  player_name text not null default 'Player' check (char_length(player_name) between 2 and 24),
  avatar jsonb not null default '{"skin":2,"hair":1,"hairColor":0,"outfit":0,"accessory":0,"bg":0}',
  avatar_path text,
  interests text[] not null default '{}' check (cardinality(interests) <= 20),
  goals_note text not null default '' check (char_length(goals_note) <= 500),
  xp_total bigint not null default 0 check (xp_total >= 0),
  credits bigint not null default 0 check (credits >= 0),
  missions_completed int not null default 0,
  invite_code text not null unique,
  onboarded boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  sound boolean not null default true,
  haptics boolean not null default true,
  notifications_enabled boolean not null default true,
  notification_prefs jsonb not null default '{"mission_new":true,"mission_update":true,"message":true,"mission_complete":true,"level_up":true,"connection":true,"duo_level":true}',
  quiet_start time,
  quiet_end time,
  timezone text not null default 'Europe/Berlin',
  reduced_motion boolean not null default false,
  updated_at timestamptz not null default now()
);

create or replace function public.new_invite_code() returns text
language plpgsql volatile as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where invite_code = code);
  end loop;
  return code;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, player_name, invite_code)
  values (new.id, 'Player' || substr(replace(new.id::text, '-', ''), 1, 4), public.new_invite_code());
  insert into public.user_settings (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.user_today(p_user uuid) returns date
language sql stable security definer set search_path = public as $$
  select (now() at time zone coalesce((select timezone from public.user_settings where user_id = p_user), 'Europe/Berlin'))::date
$$;

-- ---------------------------------------------------------------------
-- Connections (partner / friend / family / crew)
-- ---------------------------------------------------------------------
create table public.connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  type text not null default 'friend' check (type in ('partner','friend','family','crew')),
  status text not null default 'pending' check (status in ('pending','accepted','blocked')),
  bond_points bigint not null default 0 check (bond_points >= 0),
  shared_missions int not null default 0,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester_id <> addressee_id)
);
create unique index connections_pair_uq on public.connections (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index connections_addressee_idx on public.connections (addressee_id);

create or replace function public.connection_between(a uuid, b uuid) returns public.connections
language sql stable security definer set search_path = public as $$
  select * from public.connections
  where least(requester_id, addressee_id) = least(a, b) and greatest(requester_id, addressee_id) = greatest(a, b)
$$;

create or replace function public.is_connected(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select a = b or exists (
    select 1 from public.connections
    where least(requester_id, addressee_id) = least(a, b) and greatest(requester_id, addressee_id) = greatest(a, b)
      and status = 'accepted')
$$;

-- profile visibility: self, accepted connections and pending requests
create or replace function public.can_see_profile(viewer uuid, target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select viewer = target or exists (
    select 1 from public.connections
    where least(requester_id, addressee_id) = least(viewer, target) and greatest(requester_id, addressee_id) = greatest(viewer, target)
      and status in ('accepted','pending'))
$$;

-- ---------------------------------------------------------------------
-- Conversations & messages
-- ---------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'direct' check (kind in ('direct')),
  created_at timestamptz not null default now()
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz,
  muted boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members (user_id);

create or replace function public.is_member(p_conversation uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_members where conversation_id = p_conversation and user_id = p_user)
$$;

-- every other member must still be an accepted connection
create or replace function public.can_message(p_conversation uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_member(p_conversation, p_user) and not exists (
    select 1 from public.conversation_members m
    where m.conversation_id = p_conversation and m.user_id <> p_user and not public.is_connected(p_user, m.user_id))
$$;

-- ---------------------------------------------------------------------
-- Missions
-- ---------------------------------------------------------------------
create table public.missions (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  type text not null default 'personal' check (type in ('story','relationship','daily','weekly','exploration','coop','secret','random','personal')),
  difficulty text not null check (difficulty in ('mini','easy','normal','hard','epic','legendary')),
  skills text[] not null default '{}' check (skills <@ array['fitness','mental','knowledge','creativity','exploration','discipline','social']),
  est_minutes int check (est_minutes between 1 and 100000),
  cost_estimate numeric(10,2) check (cost_estimate >= 0),
  budget_limit numeric(10,2) check (budget_limit >= 0),
  starts_at timestamptz,
  deadline timestamptz,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  place_name text check (char_length(place_name) <= 200),
  radius_m int not null default 100,
  completion_method text not null default 'self' check (completion_method in ('self','checklist','photo','creator','gps','joint','value')),
  value_target numeric check (value_target > 0),
  value_unit text check (char_length(value_unit) <= 24),
  alt_paths text[] not null default '{}' check (cardinality(alt_paths) <= 5),
  image_path text,
  reward_xp int not null,
  reward_credits int not null,
  reward_bond int not null default 0,
  status text not null default 'active' check (status in ('draft','scheduled','active','cancelled')),
  source_conversation_id uuid references public.conversations(id) on delete set null,
  created_at timestamptz not null default now(),
  check (deadline is null or starts_at is null or deadline > starts_at),
  check (completion_method <> 'gps' or (lat is not null and lng is not null)),
  check (completion_method <> 'value' or value_target is not null)
);
create index missions_creator_idx on public.missions (creator_id, created_at desc);

create table public.mission_objectives (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  position int not null default 0
);
create index mission_objectives_mission_idx on public.mission_objectives (mission_id, position);

create table public.mission_assignments (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions(id) on delete cascade,
  assignee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('draft','scheduled','available','accepted','in_progress','paused','awaiting_confirmation','completed','declined','expired','cancelled')),
  done_objectives uuid[] not null default '{}',
  postponed_until timestamptz,
  accepted_at timestamptz,
  submitted_at timestamptz,
  completed_at timestamptz,
  proof jsonb,
  response_note text check (char_length(response_note) <= 500),
  updated_at timestamptz not null default now(),
  unique (mission_id, assignee_id)
);
create index mission_assignments_assignee_idx on public.mission_assignments (assignee_id, status);

-- one completion per assignment = rewards are granted exactly once
create table public.mission_completions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null unique references public.mission_assignments(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  creator_id uuid not null,
  xp int not null,
  credits int not null,
  bond int not null,
  capped boolean not null default false,
  creator_note text,
  created_at timestamptz not null default now()
);
create index mission_completions_user_idx on public.mission_completions (user_id, created_at desc);

create or replace function public.can_see_mission(p_mission uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.missions where id = p_mission and creator_id = p_user)
      or exists (select 1 from public.mission_assignments where mission_id = p_mission and assignee_id = p_user and status <> 'draft')
$$;

-- ---------------------------------------------------------------------
-- Goals, recurring quests
-- ---------------------------------------------------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  skill text check (skill in ('fitness','mental','knowledge','creativity','exploration','discipline','social')),
  created_at timestamptz not null default now()
);
create index goals_owner_idx on public.goals (owner_id);

create table public.recurring_quests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  goal_id uuid references public.goals(id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  difficulty text not null check (difficulty in ('mini','easy','normal','hard','epic','legendary')),
  skills text[] not null default '{}' check (skills <@ array['fitness','mental','knowledge','creativity','exploration','discipline','social']),
  frequency text not null check (frequency in ('daily','weekly','monthly','weekdays','flex')),
  weekdays int[] not null default '{1,2,3,4,5,6,7}' check (weekdays <@ array[1,2,3,4,5,6,7] and cardinality(weekdays) >= 1),
  times_per_week int not null default 3 check (times_per_week between 1 and 7),
  value_target numeric check (value_target > 0),
  value_unit text check (char_length(value_unit) <= 24),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index recurring_quests_owner_idx on public.recurring_quests (owner_id);

-- enforce the difficulty cap for recurring quests from config
create or replace function public.check_quest_difficulty() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.difficulty_rank(new.difficulty) > public.difficulty_rank(public.cfg()->'caps'->>'maxQuestDifficulty') then
    raise exception 'Daily Quests dürfen höchstens % sein', public.cfg()->'caps'->>'maxQuestDifficulty';
  end if;
  if new.goal_id is not null and not exists (select 1 from public.goals where id = new.goal_id and owner_id = new.owner_id) then
    raise exception 'Ziel nicht gefunden';
  end if;
  return new;
end $$;
create trigger recurring_quests_check before insert or update on public.recurring_quests
for each row execute function public.check_quest_difficulty();

create table public.quest_completions (
  id uuid primary key default gen_random_uuid(),
  quest_id uuid not null references public.recurring_quests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  done_on date not null,
  value numeric,
  xp int not null,
  credits int not null,
  capped boolean not null default false,
  created_at timestamptz not null default now(),
  unique (quest_id, done_on)
);
create index quest_completions_user_idx on public.quest_completions (user_id, done_on desc);

-- ---------------------------------------------------------------------
-- Progress: skills & transactions (append-only ledgers)
-- ---------------------------------------------------------------------
create table public.player_skills (
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill text not null check (skill in ('fitness','mental','knowledge','creativity','exploration','discipline','social')),
  xp bigint not null default 0 check (xp >= 0),
  primary key (user_id, skill)
);

create table public.xp_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount int not null check (amount >= 0),
  source_type text not null check (source_type in ('mission','self_mission','quest')),
  source_id uuid not null,
  reason text not null,
  created_at timestamptz not null default now(),
  unique (user_id, source_type, source_id)
);
create index xp_transactions_user_idx on public.xp_transactions (user_id, created_at desc);

create table public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount int not null,
  balance_after bigint not null check (balance_after >= 0),
  source_type text not null check (source_type in ('mission','self_mission','quest')),
  source_id uuid not null,
  reason text not null,
  created_at timestamptz not null default now(),
  unique (user_id, source_type, source_id)
);
create index credit_transactions_user_idx on public.credit_transactions (user_id, created_at desc);

create table public.bond_transactions (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.connections(id) on delete cascade,
  amount int not null check (amount >= 0),
  source_type text not null check (source_type in ('mission')),
  source_id uuid not null,
  reason text not null,
  created_at timestamptz not null default now(),
  unique (connection_id, source_type, source_id)
);
create index bond_transactions_conn_idx on public.bond_transactions (connection_id, created_at desc);

-- ---------------------------------------------------------------------
-- Places & notifications
-- ---------------------------------------------------------------------
create table public.saved_locations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('favorite','safehouse','memory','waypoint')),
  name text not null check (char_length(name) between 1 and 80),
  note text not null default '' check (char_length(note) <= 500),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  connection_id uuid references public.connections(id) on delete set null,
  created_at timestamptz not null default now()
);
create index saved_locations_owner_idx on public.saved_locations (owner_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('mission_new','mission_update','mission_complete','level_up','connection_request','connection_accepted','duo_level')),
  title text not null,
  body text not null default '',
  payload jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('text','image','mission','location','system')),
  body text not null default '' check (char_length(body) <= 4000),
  mission_id uuid references public.missions(id) on delete set null,
  image_path text,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  created_at timestamptz not null default now(),
  check (kind <> 'location' or (lat is not null and lng is not null)),
  check (kind <> 'image' or image_path is not null)
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);

-- ---------------------------------------------------------------------
-- Internal helpers (not callable by clients)
-- ---------------------------------------------------------------------
create or replace function public.notify(p_user uuid, p_type text, p_title text, p_body text, p_payload jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, payload) values (p_user, p_type, p_title, p_body, coalesce(p_payload, '{}'));
$$;

create or replace function public.dm_between(a uuid, b uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  select m1.conversation_id into cid
  from public.conversation_members m1
  join public.conversation_members m2 on m2.conversation_id = m1.conversation_id and m2.user_id = b
  join public.conversations c on c.id = m1.conversation_id and c.kind = 'direct'
  where m1.user_id = a
  limit 1;
  if cid is null then
    insert into public.conversations (kind) values ('direct') returning id into cid;
    insert into public.conversation_members (conversation_id, user_id) values (cid, a), (cid, b);
  end if;
  return cid;
end $$;

create or replace function public.system_message(a uuid, b uuid, p_body text, p_mission uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if a = b then return; end if;
  insert into public.messages (conversation_id, sender_id, kind, body, mission_id)
  values (public.dm_between(a, b), null, 'system', p_body, p_mission);
end $$;

create or replace function public.player_name(p uuid) returns text
language sql stable security definer set search_path = public as $$ select player_name from public.profiles where id = p $$;

-- sends a published mission to its recipients (chat card + notification)
create or replace function public.announce_mission(p_mission uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  m public.missions;
  a record;
begin
  select * into m from public.missions where id = p_mission;
  for a in select * from public.mission_assignments where mission_id = p_mission and assignee_id <> m.creator_id loop
    insert into public.messages (conversation_id, sender_id, kind, body, mission_id)
    values (public.dm_between(m.creator_id, a.assignee_id), m.creator_id, 'mission', m.title, m.id);
    perform public.notify(a.assignee_id, 'mission_new', 'New Mission Available',
      public.player_name(m.creator_id) || ': ' || m.title, jsonb_build_object('mission_id', m.id, 'assignment_id', a.id));
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Reward engine – the only place where XP / credits / bond are granted
-- ---------------------------------------------------------------------
create or replace function public.add_skill_xp(p_user uuid, p_skills text[], p_xp int)
returns void language plpgsql security definer set search_path = public as $$
declare s text; share int;
begin
  if p_xp <= 0 or coalesce(cardinality(p_skills), 0) = 0 then return; end if;
  share := greatest(1, round(p_xp::numeric / cardinality(p_skills)));
  foreach s in array p_skills loop
    insert into public.player_skills (user_id, skill, xp) values (p_user, s, share)
    on conflict (user_id, skill) do update set xp = public.player_skills.xp + excluded.xp;
  end loop;
end $$;

create or replace function public.self_xp_today(p_user uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0) from public.xp_transactions t
  join public.user_settings s on s.user_id = t.user_id
  where t.user_id = p_user and t.source_type in ('self_mission','quest')
    and (t.created_at at time zone s.timezone)::date = public.user_today(p_user)
$$;

-- credits/xp ledger + profile totals; returns level before/after
create or replace function public.book_rewards(p_user uuid, p_xp int, p_credits int, p_source_type text, p_source uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  before_xp bigint; after_xp bigint; new_credits bigint;
  lvl_before int; lvl_after int;
begin
  select xp_total into before_xp from public.profiles where id = p_user for update;
  insert into public.xp_transactions (user_id, amount, source_type, source_id, reason)
  values (p_user, p_xp, p_source_type, p_source, p_reason);
  update public.profiles set xp_total = xp_total + p_xp, credits = credits + p_credits
  where id = p_user returning xp_total, credits into after_xp, new_credits;
  insert into public.credit_transactions (user_id, amount, balance_after, source_type, source_id, reason)
  values (p_user, p_credits, new_credits, p_source_type, p_source, p_reason);
  lvl_before := public.level_for_xp(before_xp);
  lvl_after := public.level_for_xp(after_xp);
  if lvl_after > lvl_before then
    perform public.notify(p_user, 'level_up', 'Level Up', 'Level ' || lvl_after || ' erreicht',
      jsonb_build_object('level', lvl_after));
  end if;
  return jsonb_build_object('levelBefore', lvl_before, 'levelAfter', lvl_after, 'xpTotal', after_xp);
end $$;

create or replace function public.grant_mission_rewards(p_assignment uuid, p_creator_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a public.mission_assignments;
  m public.missions;
  conn public.connections;
  completion_id uuid;
  v_xp int; v_credits int; v_bond int := 0;
  v_capped boolean := false;
  is_self boolean;
  room bigint; peer_count int;
  lv jsonb;
  duo_before int; duo_after int;
  result jsonb;
begin
  select * into a from public.mission_assignments where id = p_assignment for update;
  if a.status = 'completed' then
    select jsonb_build_object('alreadyCompleted', true) into result;
    return result;
  end if;
  select * into m from public.missions where id = a.mission_id;
  is_self := m.creator_id = a.assignee_id;
  v_xp := m.reward_xp; v_credits := m.reward_credits;

  if is_self then
    room := greatest(0, (public.cfg()->'caps'->>'selfXpPerDay')::int - public.self_xp_today(a.assignee_id));
    if v_xp > room then
      v_credits := case when v_xp = 0 then 0 else floor(v_credits * room::numeric / v_xp) end;
      v_xp := room; v_capped := true;
    end if;
  else
    select count(*) into peer_count from public.mission_completions
    where user_id = a.assignee_id and creator_id = m.creator_id and xp > 0
      and (created_at at time zone (select timezone from public.user_settings where user_id = a.assignee_id))::date = public.user_today(a.assignee_id);
    if peer_count >= (public.cfg()->'caps'->>'peerMissionsPerCreatorPerDay')::int then
      v_xp := 0; v_credits := 0; v_capped := true;
    end if;
  end if;

  -- the unique constraint on assignment_id makes double execution impossible
  insert into public.mission_completions (assignment_id, mission_id, user_id, creator_id, xp, credits, bond, capped, creator_note)
  values (a.id, m.id, a.assignee_id, m.creator_id, v_xp, v_credits, 0, v_capped, p_creator_note)
  on conflict (assignment_id) do nothing
  returning id into completion_id;
  if completion_id is null then
    return jsonb_build_object('alreadyCompleted', true);
  end if;

  lv := public.book_rewards(a.assignee_id, v_xp, v_credits, case when is_self then 'self_mission' else 'mission' end, a.id, 'Mission: ' || m.title);
  perform public.add_skill_xp(a.assignee_id, m.skills, v_xp);

  update public.profiles set missions_completed = missions_completed + 1 where id = a.assignee_id;
  update public.mission_assignments set status = 'completed', completed_at = now(), updated_at = now() where id = a.id;

  -- bond for missions between connected players (not affected by caps: it's shared progress, still once per assignment)
  if not is_self then
    select * into conn from public.connection_between(m.creator_id, a.assignee_id);
    if conn.id is not null and conn.status = 'accepted' and not v_capped then
      v_bond := m.reward_bond;
      insert into public.bond_transactions (connection_id, amount, source_type, source_id, reason)
      values (conn.id, v_bond, 'mission', a.id, 'Mission: ' || m.title)
      on conflict do nothing;
      duo_before := public.duo_level_for(conn.bond_points);
      update public.connections set bond_points = bond_points + v_bond, shared_missions = shared_missions + 1
      where id = conn.id returning public.duo_level_for(bond_points) into duo_after;
      update public.mission_completions set bond = v_bond where id = completion_id;
      if duo_after > duo_before then
        perform public.notify(m.creator_id, 'duo_level', 'Duo Level Increased', 'Duo-Level ' || duo_after || ' mit ' || public.player_name(a.assignee_id),
          jsonb_build_object('connection_id', conn.id, 'level', duo_after));
        perform public.notify(a.assignee_id, 'duo_level', 'Duo Level Increased', 'Duo-Level ' || duo_after || ' mit ' || public.player_name(m.creator_id),
          jsonb_build_object('connection_id', conn.id, 'level', duo_after));
      end if;
    end if;
    perform public.notify(m.creator_id, 'mission_update', 'Mission Complete',
      public.player_name(a.assignee_id) || ' hat „' || m.title || '“ abgeschlossen', jsonb_build_object('mission_id', m.id, 'assignment_id', a.id));
    perform public.system_message(m.creator_id, a.assignee_id, 'MISSION COMPLETE · ' || m.title, m.id);
  end if;

  result := jsonb_build_object(
    'xp', v_xp, 'credits', v_credits, 'bond', v_bond, 'capped', v_capped,
    'levelBefore', lv->'levelBefore', 'levelAfter', lv->'levelAfter', 'xpTotal', lv->'xpTotal',
    'duoLevelBefore', duo_before, 'duoLevelAfter', duo_after, 'connectionId', conn.id,
    'title', m.title, 'creatorNote', p_creator_note, 'creatorId', m.creator_id,
    'missionId', m.id, 'assignmentId', a.id);
  perform public.notify(a.assignee_id, 'mission_complete', 'Mission Complete', m.title, result);
  return result;
end $$;

-- ---------------------------------------------------------------------
-- Client API (RPC)
-- ---------------------------------------------------------------------
create or replace function public.require_uid() returns uuid
language plpgsql stable as $$
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet' using errcode = '28000'; end if;
  return auth.uid();
end $$;

create or replace function public.create_mission(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.require_uid();
  c jsonb := public.cfg();
  recipients uuid[];
  r uuid;
  diff text := p->>'difficulty';
  method text := coalesce(p->>'completionMethod', 'self');
  self_only boolean;
  with_bond boolean;
  coop boolean;
  rew jsonb;
  mid uuid;
  st text;
  starts timestamptz := nullif(p->>'startsAt', '')::timestamptz;
  radius int;
  obj text; pos int := 0;
  assignment_status text;
begin
  select array_agg(distinct x::uuid) into recipients from jsonb_array_elements_text(coalesce(p->'recipientIds', '[]')) x;
  if recipients is null or cardinality(recipients) = 0 then raise exception 'Mindestens ein Empfänger erforderlich'; end if;
  if cardinality(recipients) > 8 then raise exception 'Maximal 8 Empfänger'; end if;
  foreach r in array recipients loop
    if not public.is_connected(uid, r) then raise exception 'Empfänger ist nicht mit dir verbunden'; end if;
  end loop;
  if public.difficulty_rank(diff) is null then raise exception 'Ungültige Schwierigkeit'; end if;

  self_only := recipients = array[uid];
  if self_only and public.difficulty_rank(diff) > public.difficulty_rank(c->'caps'->>'maxSelfDifficulty') then
    raise exception 'Eigene Missionen dürfen höchstens % sein', c->'caps'->>'maxSelfDifficulty';
  end if;
  if self_only and method in ('creator', 'joint') then method := 'self'; end if;
  if method = 'joint' and cardinality(recipients) < 2 then raise exception 'Gemeinsame Bestätigung braucht mindestens zwei Spieler'; end if;
  if method = 'checklist' and coalesce(jsonb_array_length(p->'objectives'), 0) = 0 then raise exception 'Checkliste braucht Teilaufgaben'; end if;

  radius := least(greatest(coalesce((p->>'radiusM')::int, (c->'gps'->>'defaultRadius')::int), (c->'gps'->>'minRadius')::int), (c->'gps'->>'maxRadius')::int);
  with_bond := not self_only;
  coop := method = 'joint' or (p->>'type') = 'coop';
  rew := c->'rewards'->diff;

  if coalesce((p->>'asDraft')::boolean, false) then st := 'draft';
  elsif starts is not null and starts > now() then st := 'scheduled';
  else st := 'active'; end if;

  insert into public.missions (creator_id, title, description, type, difficulty, skills, est_minutes, cost_estimate, budget_limit,
    starts_at, deadline, lat, lng, place_name, radius_m, completion_method, value_target, value_unit, alt_paths, image_path,
    reward_xp, reward_credits, reward_bond, status, source_conversation_id)
  values (uid, trim(p->>'title'), coalesce(p->>'description', ''), coalesce(p->>'type', 'personal'), diff,
    coalesce(array(select jsonb_array_elements_text(p->'skills')), '{}'),
    nullif(p->>'estMinutes', '')::int, nullif(p->>'costEstimate', '')::numeric, nullif(p->>'budgetLimit', '')::numeric,
    starts, nullif(p->>'deadline', '')::timestamptz,
    nullif(p->>'lat', '')::double precision, nullif(p->>'lng', '')::double precision, nullif(p->>'placeName', ''),
    radius, method, nullif(p->>'valueTarget', '')::numeric, nullif(p->>'valueUnit', ''),
    coalesce(array(select jsonb_array_elements_text(p->'altPaths')), '{}'),
    case when p->>'imagePath' like uid::text || '/%' then p->>'imagePath' end,
    (rew->>'xp')::int, (rew->>'credits')::int,
    case when with_bond then round((rew->>'bond')::int * case when coop then (c->>'coopBondMultiplier')::numeric else 1 end) else 0 end,
    st, public.try_uuid(p->>'sourceConversationId'))
  returning id into mid;

  for obj in select jsonb_array_elements_text(coalesce(p->'objectives', '[]')) loop
    if char_length(trim(obj)) > 0 then
      insert into public.mission_objectives (mission_id, title, position) values (mid, trim(obj), pos);
      pos := pos + 1;
    end if;
  end loop;

  foreach r in array recipients loop
    assignment_status := case st when 'draft' then 'draft' when 'scheduled' then 'scheduled'
                                 else case when r = uid then 'accepted' else 'available' end end;
    insert into public.mission_assignments (mission_id, assignee_id, status, accepted_at)
    values (mid, r, assignment_status, case when assignment_status = 'accepted' then now() end);
  end loop;

  if st = 'active' then perform public.announce_mission(mid); end if;
  return mid;
end $$;

create or replace function public.publish_mission(p_mission uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.require_uid(); m public.missions;
begin
  select * into m from public.missions where id = p_mission and creator_id = uid for update;
  if m.id is null or m.status <> 'draft' then raise exception 'Entwurf nicht gefunden'; end if;
  if m.starts_at is not null and m.starts_at > now() then
    update public.missions set status = 'scheduled' where id = m.id;
    update public.mission_assignments set status = 'scheduled', updated_at = now() where mission_id = m.id;
  else
    update public.missions set status = 'active' where id = m.id;
    update public.mission_assignments set status = case when assignee_id = uid then 'accepted' else 'available' end,
      accepted_at = case when assignee_id = uid then now() end, updated_at = now() where mission_id = m.id;
    perform public.announce_mission(m.id);
  end if;
end $$;

-- creator cancels (or deletes a draft). No penalties for anyone.
create or replace function public.cancel_mission(p_mission uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.require_uid(); m public.missions; a record;
begin
  select * into m from public.missions where id = p_mission and creator_id = uid for update;
  if m.id is null then raise exception 'Mission nicht gefunden'; end if;
  if m.status = 'draft' then delete from public.missions where id = m.id; return; end if;
  update public.missions set status = 'cancelled' where id = m.id;
  for a in select * from public.mission_assignments where mission_id = m.id
    and status not in ('completed','declined','expired','cancelled') loop
    update public.mission_assignments set status = 'cancelled', updated_at = now() where id = a.id;
    if a.assignee_id <> uid then
      perform public.notify(a.assignee_id, 'mission_update', 'Mission abgebrochen', m.title, jsonb_build_object('mission_id', m.id));
      perform public.system_message(uid, a.assignee_id, 'Mission abgebrochen · ' || m.title, m.id);
    end if;
  end loop;
end $$;

create or replace function public.respond_mission(p_assignment uuid, p_action text, p_note text default null, p_until timestamptz default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.require_uid();
  a public.mission_assignments; m public.missions;
  next_status text;
  msg text;
begin
  select * into a from public.mission_assignments where id = p_assignment and assignee_id = uid for update;
  if a.id is null then raise exception 'Mission nicht gefunden'; end if;
  select * into m from public.missions where id = a.mission_id;
  if m.status = 'cancelled' then raise exception 'Mission wurde abgebrochen'; end if;
  if p_note is not null and char_length(p_note) > 500 then raise exception 'Notiz zu lang'; end if;

  next_status := case
    when p_action = 'accept'   and a.status in ('available','scheduled') then 'accepted'
    when p_action = 'decline'  and a.status in ('available','scheduled') then 'declined'
    when p_action = 'start'    and a.status = 'accepted' then 'in_progress'
    when p_action = 'pause'    and a.status = 'in_progress' then 'paused'
    when p_action = 'resume'   and a.status = 'paused' then 'in_progress'
    when p_action = 'abandon'  and a.status in ('accepted','in_progress','paused') then 'declined'
    when p_action = 'postpone' and a.status in ('available','accepted','in_progress','paused') then 'scheduled'
    when p_action = 'negotiate' and a.status in ('available','scheduled','accepted') then a.status
  end;
  if next_status is null then raise exception 'Aktion % ist im Status % nicht möglich', p_action, a.status; end if;
  if p_action = 'postpone' and (p_until is null or p_until <= now()) then raise exception 'Bitte einen Zeitpunkt in der Zukunft wählen'; end if;
  if m.deadline is not null and m.deadline < now() and p_action in ('accept','start','resume') then raise exception 'Deadline ist abgelaufen'; end if;

  update public.mission_assignments set
    status = next_status,
    accepted_at = case when p_action = 'accept' then now() else accepted_at end,
    postponed_until = case when p_action = 'postpone' then p_until else postponed_until end,
    response_note = coalesce(p_note, response_note),
    updated_at = now()
  where id = a.id;

  if m.creator_id <> uid and p_action in ('accept','decline','postpone','negotiate','abandon') then
    msg := case p_action
      when 'accept' then ' hat die Mission angenommen'
      when 'decline' then ' hat die Mission abgelehnt'
      when 'postpone' then ' hat die Mission verschoben'
      when 'negotiate' then ' möchte die Mission neu abstimmen'
      when 'abandon' then ' hat die Mission beendet' end;
    perform public.notify(m.creator_id, 'mission_update', m.title, public.player_name(uid) || msg,
      jsonb_build_object('mission_id', m.id, 'assignment_id', a.id, 'action', p_action, 'note', p_note));
    perform public.system_message(uid, m.creator_id, public.player_name(uid) || msg || ' · ' || m.title
      || coalesce(' – „' || p_note || '“', ''), m.id);
  end if;
  return next_status;
end $$;

create or replace function public.toggle_objective(p_assignment uuid, p_objective uuid, p_done boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.require_uid(); a public.mission_assignments;
begin
  select * into a from public.mission_assignments where id = p_assignment and assignee_id = uid for update;
  if a.id is null then raise exception 'Mission nicht gefunden'; end if;
  if a.status not in ('accepted','in_progress','paused') then raise exception 'Mission ist nicht aktiv'; end if;
  if not exists (select 1 from public.mission_objectives where id = p_objective and mission_id = a.mission_id) then
    raise exception 'Teilaufgabe nicht gefunden';
  end if;
  update public.mission_assignments set
    done_objectives = case when p_done then array(select distinct unnest(done_objectives || p_objective))
                           else array_remove(done_objectives, p_objective) end,
    status = case when status = 'accepted' then 'in_progress' else status end,
    updated_at = now()
  where id = a.id;
end $$;

create or replace function public.submit_completion(p_assignment uuid, p jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.require_uid();
  a public.mission_assignments; m public.missions;
  c jsonb := public.cfg();
  dist double precision; acc double precision;
  open_objectives int;
  needs_confirmation boolean := false;
  gps_failed boolean := false;
  v_proof jsonb := '{}';
  pending int; res jsonb; other record;
begin
  select * into a from public.mission_assignments where id = p_assignment and assignee_id = uid for update;
  if a.id is null then raise exception 'Mission nicht gefunden'; end if;
  select * into m from public.missions where id = a.mission_id;
  if a.status = 'completed' then raise exception 'Mission bereits abgeschlossen'; end if;
  if a.status not in ('accepted','in_progress','paused') then raise exception 'Mission ist nicht aktiv (%)', a.status; end if;
  if m.deadline is not null and m.deadline < now() then
    update public.mission_assignments set status = 'expired', updated_at = now() where id = a.id;
    raise exception 'Deadline ist abgelaufen';
  end if;

  select count(*) into open_objectives from public.mission_objectives o where o.mission_id = m.id and not (o.id = any(a.done_objectives));
  if open_objectives > 0 then raise exception 'Noch % Teilaufgabe(n) offen', open_objectives; end if;

  if p ? 'note' then v_proof := v_proof || jsonb_build_object('note', left(p->>'note', 500)); end if;
  if p->>'photoPath' is not null then
    if p->>'photoPath' not like uid::text || '/%' then raise exception 'Ungültiger Foto-Pfad'; end if;
    v_proof := v_proof || jsonb_build_object('photoPath', p->>'photoPath');
  end if;

  case m.completion_method
    when 'photo' then
      if p->>'photoPath' is null then raise exception 'Foto als Nachweis erforderlich'; end if;
    when 'value' then
      if (p->>'value') is null then raise exception 'Bitte Wert eintragen'; end if;
      v_proof := v_proof || jsonb_build_object('value', (p->>'value')::numeric);
      if (p->>'value')::numeric < m.value_target then
        raise exception 'Ziel noch nicht erreicht (% / % %)', p->>'value', m.value_target, coalesce(m.value_unit, '');
      end if;
    when 'gps' then
      if coalesce((p->>'requestManual')::boolean, false) then
        gps_failed := true;
      else
        if p->>'lat' is null or p->>'lng' is null then raise exception 'Standort erforderlich'; end if;
        acc := coalesce((p->>'accuracy')::double precision, 0);
        dist := 2 * 6371000 * asin(least(1, sqrt(
          power(sin(radians((p->>'lat')::double precision - m.lat) / 2), 2) +
          cos(radians(m.lat)) * cos(radians((p->>'lat')::double precision)) *
          power(sin(radians((p->>'lng')::double precision - m.lng) / 2), 2))));
        v_proof := v_proof || jsonb_build_object('lat', (p->>'lat')::double precision, 'lng', (p->>'lng')::double precision,
          'accuracy', acc, 'distance', round(dist));
        if dist > m.radius_m + least(greatest(acc, 0), (c->'gps'->>'maxAccuracyBonus')::double precision) then
          raise exception 'Noch % m vom Ziel entfernt', round(dist - m.radius_m);
        end if;
      end if;
    else null;
  end case;

  -- alternative confirmation when GPS is unreliable
  if gps_failed then
    if m.creator_id <> uid then needs_confirmation := true;
    elsif p->>'photoPath' is null then raise exception 'Alternative Bestätigung: bitte ein Foto als Nachweis hinzufügen';
    end if;
  end if;
  if m.completion_method = 'creator' and m.creator_id <> uid then needs_confirmation := true; end if;

  update public.mission_assignments set proof = v_proof, submitted_at = now(), updated_at = now() where id = a.id;

  if m.completion_method = 'joint' then
    update public.mission_assignments set status = 'awaiting_confirmation' where id = a.id;
    select count(*) into pending from public.mission_assignments
    where mission_id = m.id and status not in ('awaiting_confirmation','completed','declined','cancelled','expired');
    if pending > 0 then
      for other in select assignee_id from public.mission_assignments where mission_id = m.id and assignee_id <> uid and status not in ('declined','cancelled','expired') loop
        perform public.notify(other.assignee_id, 'mission_update', m.title, public.player_name(uid) || ' hat den eigenen Teil bestätigt', jsonb_build_object('mission_id', m.id));
      end loop;
      return jsonb_build_object('status', 'awaiting_confirmation', 'waitingFor', pending);
    end if;
    -- everybody confirmed → grant all, return the caller's result
    for other in select id from public.mission_assignments where mission_id = m.id and status = 'awaiting_confirmation' and id <> a.id loop
      perform public.grant_mission_rewards(other.id);
    end loop;
    return public.grant_mission_rewards(a.id);
  end if;

  if needs_confirmation then
    update public.mission_assignments set status = 'awaiting_confirmation' where id = a.id;
    perform public.notify(m.creator_id, 'mission_update', 'Bestätigung benötigt',
      public.player_name(uid) || ' hat „' || m.title || '“ erledigt', jsonb_build_object('mission_id', m.id, 'assignment_id', a.id, 'action', 'confirm'));
    perform public.system_message(uid, m.creator_id, public.player_name(uid) || ' wartet auf deine Bestätigung · ' || m.title, m.id);
    return jsonb_build_object('status', 'awaiting_confirmation');
  end if;

  res := public.grant_mission_rewards(a.id);
  return res;
end $$;

create or replace function public.confirm_completion(p_assignment uuid, p_approve boolean, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.require_uid(); a public.mission_assignments; m public.missions;
begin
  select * into a from public.mission_assignments where id = p_assignment for update;
  select * into m from public.missions where id = a.mission_id;
  if m.id is null or m.creator_id <> uid then raise exception 'Nur der Auftraggeber kann bestätigen'; end if;
  if a.status <> 'awaiting_confirmation' then raise exception 'Keine Bestätigung offen'; end if;
  if p_note is not null and char_length(p_note) > 500 then raise exception 'Notiz zu lang'; end if;
  if p_approve then
    return public.grant_mission_rewards(a.id, p_note);
  end if;
  update public.mission_assignments set status = 'in_progress', response_note = p_note, submitted_at = null, updated_at = now() where id = a.id;
  perform public.notify(a.assignee_id, 'mission_update', m.title, 'Noch nicht ganz – ' || coalesce(p_note, 'bitte nochmal versuchen'),
    jsonb_build_object('mission_id', m.id, 'assignment_id', a.id));
  perform public.system_message(uid, a.assignee_id, 'Nachweis zurückgegeben · ' || m.title || coalesce(' – „' || p_note || '“', ''), m.id);
  return jsonb_build_object('status', 'in_progress');
end $$;

create or replace function public.complete_quest(p_quest uuid, p_value numeric default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.require_uid();
  q public.recurring_quests;
  today date := public.user_today(uid);
  wk date := date_trunc('week', today)::date;
  in_week int; in_month int; done_today boolean;
  rew jsonb; v_xp int; v_credits int; room bigint; v_capped boolean := false;
  cid uuid; lv jsonb; res jsonb;
begin
  select * into q from public.recurring_quests where id = p_quest and owner_id = uid;
  if q.id is null or not q.active then raise exception 'Quest nicht gefunden'; end if;
  perform 1 from public.profiles where id = uid for update; -- serialise per player

  select exists (select 1 from public.quest_completions where quest_id = q.id and done_on = today) into done_today;
  select count(*) into in_week from public.quest_completions where quest_id = q.id and done_on between wk and today;
  select count(*) into in_month from public.quest_completions where quest_id = q.id and date_trunc('month', done_on) = date_trunc('month', today);
  if done_today
     or (q.frequency = 'weekly' and in_week >= 1)
     or (q.frequency = 'flex' and in_week >= q.times_per_week)
     or (q.frequency = 'monthly' and in_month >= 1) then
    raise exception 'Für diesen Zeitraum bereits erledigt';
  end if;
  if q.value_target is not null and (p_value is null or p_value < q.value_target) then
    raise exception 'Ziel: % %', q.value_target, coalesce(q.value_unit, '');
  end if;

  rew := public.cfg()->'rewards'->q.difficulty;
  v_xp := (rew->>'xp')::int; v_credits := (rew->>'credits')::int;
  room := greatest(0, (public.cfg()->'caps'->>'selfXpPerDay')::int - public.self_xp_today(uid));
  if v_xp > room then
    v_credits := case when v_xp = 0 then 0 else floor(v_credits * room::numeric / v_xp) end;
    v_xp := room; v_capped := true;
  end if;

  insert into public.quest_completions (quest_id, user_id, done_on, value, xp, credits, capped)
  values (q.id, uid, today, p_value, v_xp, v_credits, v_capped) returning id into cid;
  lv := public.book_rewards(uid, v_xp, v_credits, 'quest', cid, 'Daily Quest: ' || q.title);
  perform public.add_skill_xp(uid, q.skills, v_xp);

  res := jsonb_build_object('xp', v_xp, 'credits', v_credits, 'bond', 0, 'capped', v_capped,
    'levelBefore', lv->'levelBefore', 'levelAfter', lv->'levelAfter', 'xpTotal', lv->'xpTotal', 'title', q.title);
  return res;
end $$;

-- ---------------- connections ----------------
create or replace function public.request_connection(p_code text, p_type text default 'friend')
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.require_uid(); target uuid; existing public.connections;
begin
  if p_type not in ('partner','friend','family','crew') then raise exception 'Ungültiger Verbindungstyp'; end if;
  select id into target from public.profiles where invite_code = upper(trim(p_code));
  if target is null or target = uid then raise exception 'Code ungültig'; end if;
  select * into existing from public.connection_between(uid, target);
  if existing.id is not null then
    if existing.status = 'blocked' then raise exception 'Code ungültig'; end if;
    if existing.status = 'accepted' then raise exception 'Ihr seid bereits verbunden'; end if;
    if existing.addressee_id = uid then
      perform public.respond_connection(existing.id, true);
      return jsonb_build_object('status', 'accepted', 'id', existing.id);
    end if;
    return jsonb_build_object('status', 'pending', 'id', existing.id);
  end if;
  insert into public.connections (requester_id, addressee_id, type) values (uid, target, p_type) returning * into existing;
  perform public.notify(target, 'connection_request', 'Neue Crew-Anfrage', public.player_name(uid) || ' möchte sich verbinden',
    jsonb_build_object('connection_id', existing.id));
  return jsonb_build_object('status', 'pending', 'id', existing.id);
end $$;

create or replace function public.respond_connection(p_connection uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.require_uid(); c public.connections;
begin
  select * into c from public.connections where id = p_connection and addressee_id = uid and status = 'pending' for update;
  if c.id is null then raise exception 'Anfrage nicht gefunden'; end if;
  if not p_accept then delete from public.connections where id = c.id; return; end if;
  update public.connections set status = 'accepted', accepted_at = now() where id = c.id;
  perform public.system_message(c.requester_id, uid, 'Ihr seid jetzt verbunden · New Allies');
  perform public.notify(c.requester_id, 'connection_accepted', 'Crew erweitert', public.player_name(uid) || ' hat deine Anfrage angenommen',
    jsonb_build_object('connection_id', c.id));
end $$;

create or replace function public.update_connection_type(p_connection uuid, p_type text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.require_uid();
begin
  if p_type not in ('partner','friend','family','crew') then raise exception 'Ungültiger Verbindungstyp'; end if;
  update public.connections set type = p_type
  where id = p_connection and status = 'accepted' and uid in (requester_id, addressee_id);
  if not found then raise exception 'Verbindung nicht gefunden'; end if;
end $$;

create or replace function public.remove_connection(p_connection uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.require_uid();
begin
  delete from public.connections where id = p_connection and uid in (requester_id, addressee_id) and status <> 'blocked';
  if not found then raise exception 'Verbindung nicht gefunden'; end if;
end $$;

create or replace function public.block_user(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.require_uid(); c public.connections;
begin
  if p_user = uid then raise exception 'Ungültig'; end if;
  select * into c from public.connection_between(uid, p_user);
  if c.id is not null then delete from public.connections where id = c.id; end if;
  insert into public.connections (requester_id, addressee_id, status) values (uid, p_user, 'blocked');
  -- open missions between both are cancelled without penalty
  update public.mission_assignments a set status = 'cancelled', updated_at = now()
  from public.missions m
  where a.mission_id = m.id and a.status not in ('completed','declined','expired','cancelled')
    and ((m.creator_id = uid and a.assignee_id = p_user) or (m.creator_id = p_user and a.assignee_id = uid));
end $$;

create or replace function public.unblock_user(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.require_uid();
begin
  delete from public.connections where requester_id = uid and addressee_id = p_user and status = 'blocked';
end $$;

create or replace function public.regenerate_invite_code() returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.require_uid(); code text := public.new_invite_code();
begin
  update public.profiles set invite_code = code where id = uid;
  return code;
end $$;

create or replace function public.open_dm(p_other uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.require_uid();
begin
  if p_other = uid or not public.is_connected(uid, p_other) then raise exception 'Nicht verbunden'; end if;
  return public.dm_between(uid, p_other);
end $$;

-- lazy world update: activates scheduled missions and expires overdue ones
create or replace function public.touch_world() returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.require_uid(); mm record;
begin
  for mm in select * from public.missions where status = 'scheduled' and starts_at <= now()
           and (creator_id = uid or exists (select 1 from public.mission_assignments x where x.mission_id = missions.id and x.assignee_id = uid)) loop
    update public.missions set status = 'active' where id = mm.id;
    update public.mission_assignments set status = case when assignee_id = mm.creator_id then 'accepted' else 'available' end,
      accepted_at = case when assignee_id = mm.creator_id then now() end, updated_at = now()
    where mission_id = mm.id and status = 'scheduled';
    perform public.announce_mission(mm.id);
  end loop;

  update public.mission_assignments set status = case when accepted_at is not null then 'accepted' else 'available' end,
    postponed_until = null, updated_at = now()
  where status = 'scheduled' and postponed_until is not null and postponed_until <= now()
    and (assignee_id = uid or mission_id in (select id from public.missions where creator_id = uid));

  update public.mission_assignments a set status = 'expired', updated_at = now()
  from public.missions m
  where a.mission_id = m.id and m.deadline is not null and m.deadline < now()
    and a.status in ('available','scheduled','accepted','in_progress','paused')
    and (a.assignee_id = uid or m.creator_id = uid);
end $$;

-- ---------------- privacy ----------------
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
    'notifications', (select coalesce(jsonb_agg(n), '[]') from public.notifications n where user_id = auth.uid())
  )
$$;

-- deletes the auth user; everything personal cascades. Storage files are removed by the client beforehand.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := public.require_uid();
begin
  delete from public.messages where sender_id = uid;
  delete from auth.users where id = uid;
end $$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.game_config enable row level security;
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.connections enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.missions enable row level security;
alter table public.mission_objectives enable row level security;
alter table public.mission_assignments enable row level security;
alter table public.mission_completions enable row level security;
alter table public.goals enable row level security;
alter table public.recurring_quests enable row level security;
alter table public.quest_completions enable row level security;
alter table public.player_skills enable row level security;
alter table public.xp_transactions enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.bond_transactions enable row level security;
alter table public.saved_locations enable row level security;
alter table public.notifications enable row level security;

create policy "config readable" on public.game_config for select to authenticated using (true);

create policy "profiles visible to self and connections" on public.profiles for select to authenticated
  using (public.can_see_profile(auth.uid(), id));
create policy "profiles self update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "settings own" on public.user_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "connections own" on public.connections for select to authenticated
  using (auth.uid() in (requester_id, addressee_id) and (status <> 'blocked' or requester_id = auth.uid()));

create policy "conversations members" on public.conversations for select to authenticated
  using (public.is_member(id, auth.uid()));
create policy "conversation members visible" on public.conversation_members for select to authenticated
  using (public.is_member(conversation_id, auth.uid()));
create policy "conversation member self update" on public.conversation_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "messages read by members" on public.messages for select to authenticated
  using (public.is_member(conversation_id, auth.uid()));
create policy "messages send" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and kind in ('text','image','location') and mission_id is null
              and public.can_message(conversation_id, auth.uid())
              and (image_path is null or image_path like conversation_id::text || '/%'));
create policy "messages delete own" on public.messages for delete to authenticated
  using (sender_id = auth.uid());

create policy "missions visible" on public.missions for select to authenticated
  using (public.can_see_mission(id, auth.uid()));
create policy "objectives visible" on public.mission_objectives for select to authenticated
  using (public.can_see_mission(mission_id, auth.uid()));
create policy "assignments visible" on public.mission_assignments for select to authenticated
  using (public.can_see_mission(mission_id, auth.uid()));
create policy "completions visible" on public.mission_completions for select to authenticated
  using (user_id = auth.uid() or creator_id = auth.uid());

create policy "goals own" on public.goals for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "quests own" on public.recurring_quests for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "quest completions own" on public.quest_completions for select to authenticated
  using (user_id = auth.uid());

create policy "skills visible" on public.player_skills for select to authenticated
  using (user_id = auth.uid() or public.is_connected(auth.uid(), user_id));
create policy "xp own" on public.xp_transactions for select to authenticated using (user_id = auth.uid());
create policy "credits own" on public.credit_transactions for select to authenticated using (user_id = auth.uid());
create policy "bond parties" on public.bond_transactions for select to authenticated
  using (exists (select 1 from public.connections c where c.id = connection_id and auth.uid() in (c.requester_id, c.addressee_id) and c.status = 'accepted'));

create policy "locations visible" on public.saved_locations for select to authenticated
  using (owner_id = auth.uid() or (connection_id is not null and exists (
    select 1 from public.connections c where c.id = connection_id and c.status = 'accepted' and auth.uid() in (c.requester_id, c.addressee_id))));
create policy "locations insert own" on public.saved_locations for insert to authenticated
  with check (owner_id = auth.uid() and (connection_id is null or exists (
    select 1 from public.connections c where c.id = connection_id and c.status = 'accepted' and auth.uid() in (c.requester_id, c.addressee_id))));
create policy "locations update own" on public.saved_locations for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "locations delete own" on public.saved_locations for delete to authenticated
  using (owner_id = auth.uid());

create policy "notifications own" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "notifications mark read" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications delete own" on public.notifications for delete to authenticated using (user_id = auth.uid());

-- column-level privileges: progress values can only change through the reward engine
revoke all on all tables in schema public from anon;
revoke insert, update, delete on all tables in schema public from authenticated;
grant select on all tables in schema public to authenticated;
grant update (player_name, avatar, avatar_path, interests, goals_note, onboarded) on public.profiles to authenticated;
grant insert, update, delete on public.user_settings to authenticated;
grant update (last_read_at, muted) on public.conversation_members to authenticated;
grant insert, delete on public.messages to authenticated;
grant insert, update, delete on public.goals to authenticated;
grant insert, update, delete on public.recurring_quests to authenticated;
grant insert, update, delete on public.saved_locations to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant delete on public.notifications to authenticated;

-- only the client API is executable; internal helpers stay private
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.create_mission(jsonb), public.publish_mission(uuid), public.cancel_mission(uuid),
  public.respond_mission(uuid, text, text, timestamptz), public.toggle_objective(uuid, uuid, boolean),
  public.submit_completion(uuid, jsonb), public.confirm_completion(uuid, boolean, text),
  public.complete_quest(uuid, numeric),
  public.request_connection(text, text), public.respond_connection(uuid, boolean), public.update_connection_type(uuid, text),
  public.remove_connection(uuid), public.block_user(uuid), public.unblock_user(uuid), public.regenerate_invite_code(),
  public.open_dm(uuid), public.touch_world(), public.export_my_data(), public.delete_my_account(),
  -- used inside RLS policies / defaults
  public.can_see_profile(uuid, uuid), public.is_member(uuid, uuid), public.can_message(uuid, uuid),
  public.can_see_mission(uuid, uuid), public.is_connected(uuid, uuid), public.cfg(), public.require_uid(),
  public.level_for_xp(bigint), public.duo_level_for(bigint), public.curve_level(bigint, jsonb), public.difficulty_rank(text),
  public.try_uuid(text)
to authenticated;

-- ---------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table
  public.messages, public.mission_assignments, public.missions, public.notifications,
  public.connections, public.profiles, public.conversation_members;

-- ---------------------------------------------------------------------
-- Storage: private buckets, access limited to owners / connections / chat members
-- Paths: avatars/{uid}/…, mission-media/{uid}/…, chat-media/{conversation_id}/…
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', false, 2097152, array['image/jpeg','image/png','image/webp']),
  ('mission-media', 'mission-media', false, 5242880, array['image/jpeg','image/png','image/webp']),
  ('chat-media', 'chat-media', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "own uploads" on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars','mission-media') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own updates" on storage.objects for update to authenticated
  using (bucket_id in ('avatars','mission-media') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own deletes" on storage.objects for delete to authenticated
  using ((bucket_id in ('avatars','mission-media') and (storage.foldername(name))[1] = auth.uid()::text)
         or (bucket_id = 'chat-media' and owner = auth.uid()));
create policy "read own or connected" on storage.objects for select to authenticated
  using (bucket_id in ('avatars','mission-media') and public.is_connected(auth.uid(), public.try_uuid((storage.foldername(name))[1])));
create policy "chat upload members" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-media' and public.can_message(public.try_uuid((storage.foldername(name))[1]), auth.uid()));
create policy "chat read members" on storage.objects for select to authenticated
  using (bucket_id = 'chat-media' and public.is_member(public.try_uuid((storage.foldername(name))[1]), auth.uid()));

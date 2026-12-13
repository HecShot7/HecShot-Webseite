-- SIDEQUEST · weekly crew coup
-- Every week the player and their crew work towards one shared goal: rewarded mission completions
-- (xp > 0, so daily caps apply) by the player or anyone in their accepted crew, Monday to Sunday in the
-- player's time zone. Whoever contributed at least one can claim the reward once per week.
-- Only totals are exposed – never who did what. Mirrored in src/game/coup.ts (checked by coup.test.ts).

create table public.crew_coups (
  user_id uuid not null references public.profiles(id) on delete cascade,
  week date not null,
  goal int not null,
  total int not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, week)
);

alter table public.xp_transactions drop constraint xp_transactions_source_type_check;
alter table public.xp_transactions add constraint xp_transactions_source_type_check
  check (source_type in ('mission','self_mission','quest','story','coup'));
alter table public.credit_transactions drop constraint credit_transactions_source_type_check;
alter table public.credit_transactions add constraint credit_transactions_source_type_check
  check (source_type in ('mission','self_mission','quest','shop','achievement','story','coup'));

-- goal and reward grow with the crew (capped at 5 members)
create or replace function public.coup_terms(p_crew int) returns jsonb
language sql immutable as $$
  select jsonb_build_object(
    'goal', 4 + 3 * least(p_crew, 5),
    'xp', 60 + 20 * least(p_crew, 5),
    'credits', 80 + 30 * least(p_crew, 5))
$$;

create or replace function public.coup_state(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  tz text := coalesce((select timezone from public.user_settings where user_id = p_user), 'Europe/Berlin');
  wk date := date_trunc('week', now() at time zone tz)::date;
  t0 timestamptz := wk::timestamp at time zone tz;
  t1 timestamptz := (wk + 7)::timestamp at time zone tz;
  crew uuid[];
  terms jsonb;
  v_total int; v_mine int;
begin
  select coalesce(array_agg(case when requester_id = p_user then addressee_id else requester_id end), '{}') into crew
  from public.connections where status = 'accepted' and p_user in (requester_id, addressee_id);
  terms := public.coup_terms(cardinality(crew));
  select count(*) filter (where user_id = p_user), count(*) into v_mine, v_total
  from public.mission_completions
  where xp > 0 and created_at >= t0 and created_at < t1 and (user_id = p_user or user_id = any(crew));
  return terms || jsonb_build_object(
    'week', wk, 'endsAt', t1, 'crew', cardinality(crew), 'total', v_total, 'mine', v_mine,
    'claimed', exists (select 1 from public.crew_coups where user_id = p_user and week = wk));
end $$;

create or replace function public.my_coup() returns jsonb
language sql stable security definer set search_path = public as $$
  select public.coup_state(public.require_uid())
$$;

create or replace function public.claim_crew_coup() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_uid();
  st jsonb;
begin
  perform 1 from public.profiles where id = me for update;
  st := public.coup_state(me);
  if (st->>'claimed')::boolean then return jsonb_build_object('alreadyClaimed', true); end if;
  if (st->>'mine')::int < 1 then raise exception 'Du musst selbst mindestens eine Mission beitragen' using errcode = 'P0001'; end if;
  if (st->>'total')::int < (st->>'goal')::int then raise exception 'Coup noch nicht geschafft' using errcode = 'P0001'; end if;
  insert into public.crew_coups (user_id, week, goal, total) values (me, (st->>'week')::date, (st->>'goal')::int, (st->>'total')::int);
  return jsonb_build_object('xp', (st->>'xp')::int, 'credits', (st->>'credits')::int)
    || public.book_rewards(me, (st->>'xp')::int, (st->>'credits')::int, 'coup',
         md5(me::text || ':coup:' || (st->>'week'))::uuid, 'Crew-Coup ' || to_char((st->>'week')::date, 'IYYY-"KW"IW'));
end $$;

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
    'story', (select coalesce(jsonb_agg(s), '[]') from public.player_story s where user_id = auth.uid()),
    'crewCoups', (select coalesce(jsonb_agg(c), '[]') from public.crew_coups c where user_id = auth.uid()),
    'pushDevices', (select coalesce(jsonb_agg(jsonb_build_object('device', d.device, 'createdAt', d.created_at, 'lastSentAt', d.last_sent_at)), '[]')
                    from public.push_subscriptions d where user_id = auth.uid())
  )
$$;

alter table public.crew_coups enable row level security;
create policy "own coups" on public.crew_coups for select to authenticated using (user_id = auth.uid());
revoke all on public.crew_coups from anon, authenticated;
grant select on public.crew_coups to authenticated;
revoke execute on function public.coup_state(uuid) from public, anon, authenticated;
revoke execute on function public.my_coup(), public.claim_crew_coup(), public.export_my_data() from public, anon;
grant execute on function public.my_coup(), public.claim_crew_coup(), public.export_my_data() to authenticated;

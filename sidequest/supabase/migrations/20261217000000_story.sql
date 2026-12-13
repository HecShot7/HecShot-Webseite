-- SIDEQUEST · Story campaign + territory ("Revier")
-- Acts are finished only by metrics the server owns (achievement_stats) and are rewarded exactly once:
-- primary key on player_story + deterministic ledger source ids. Acts must be played in order.

create table public.story_acts (
  n int primary key check (n > 0),
  title text not null,
  goals jsonb not null check (jsonb_typeof(goals) = 'array'),
  xp int not null check (xp >= 0),
  credits int not null check (credits >= 0)
);

-- generated from src/game/story.ts (story.test.ts checks both stay equal)
insert into public.story_acts (n, title, goals, xp, credits) values
  (1, 'Ankunft', '[{"metric": "missions", "goal": 1}, {"metric": "explored", "goal": 1}, {"metric": "crew", "goal": 1}]', 100, 150),
  (2, 'Routine ist eine Waffe', '[{"metric": "quests", "goal": 5}, {"metric": "questDays", "goal": 3}, {"metric": "skills", "goal": 3}]', 200, 250),
  (3, 'Leute, auf die man zählt', '[{"metric": "crewDone", "goal": 3}, {"metric": "sentDone", "goal": 3}, {"metric": "duo", "goal": 2}]', 300, 400),
  (4, 'Dein Revier', '[{"metric": "explored", "goal": 8}, {"metric": "missions", "goal": 20}, {"metric": "level", "goal": 8}]', 450, 600),
  (5, 'Ruf der Stadt', '[{"metric": "questDays", "goal": 21}, {"metric": "duo", "goal": 5}, {"metric": "explored", "goal": 20}]', 700, 1000);

create table public.player_story (
  user_id uuid not null references public.profiles(id) on delete cascade,
  act int not null references public.story_acts(n),
  completed_at timestamptz not null default now(),
  primary key (user_id, act)
);

alter table public.xp_transactions drop constraint xp_transactions_source_type_check;
alter table public.xp_transactions add constraint xp_transactions_source_type_check
  check (source_type in ('mission','self_mission','quest','story'));
alter table public.credit_transactions drop constraint credit_transactions_source_type_check;
alter table public.credit_transactions add constraint credit_transactions_source_type_check
  check (source_type in ('mission','self_mission','quest','shop','achievement','story'));

create or replace function public.claim_story_act(p_act int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_uid();
  a public.story_acts;
  st jsonb;
  g jsonb;
  lv jsonb;
begin
  select * into a from public.story_acts where n = p_act;
  if not found then raise exception 'Unbekannter Akt' using errcode = 'P0001'; end if;
  -- serialise claims of one player
  perform 1 from public.profiles where id = me for update;
  if exists (select 1 from public.player_story where user_id = me and act = p_act) then
    return jsonb_build_object('alreadyClaimed', true);
  end if;
  if p_act > 1 and not exists (select 1 from public.player_story where user_id = me and act = p_act - 1) then
    raise exception 'Erst den vorherigen Akt abschließen' using errcode = 'P0001';
  end if;
  st := public.achievement_stats(me);
  for g in select * from jsonb_array_elements(a.goals) loop
    if coalesce((st ->> (g ->> 'metric'))::int, 0) < (g ->> 'goal')::int then
      raise exception 'Akt noch nicht geschafft' using errcode = 'P0001';
    end if;
  end loop;
  insert into public.player_story (user_id, act) values (me, p_act);
  lv := public.book_rewards(me, a.xp, a.credits, 'story', md5(me::text || ':story:' || p_act)::uuid, 'Story: Akt ' || p_act || ' – ' || a.title);
  return jsonb_build_object('act', p_act, 'xp', a.xp, 'credits', a.credits) || lv;
end $$;

-- territory: ~200 m blocks with a verified GPS check-in on a rewarded mission (same cells as the 'explored' metric).
-- Only the player's own blocks – where someone has been is private.
create or replace function public.my_territory() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_array(i, j, n) order by i, j), '[]'::jsonb) from (
    select round(((a.proof->>'lat')::float8 / 0.002)::numeric)::int as i,
           round(((a.proof->>'lng')::float8 / 0.002)::numeric)::int as j,
           count(*)::int as n
    from public.mission_completions c join public.mission_assignments a on a.id = c.assignment_id
    where c.user_id = public.require_uid() and c.xp > 0 and a.proof ? 'lat'
    group by 1, 2
  ) cells
$$;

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
    'pushDevices', (select coalesce(jsonb_agg(jsonb_build_object('device', d.device, 'createdAt', d.created_at, 'lastSentAt', d.last_sent_at)), '[]')
                    from public.push_subscriptions d where user_id = auth.uid())
  )
$$;

-- ---------------------------------------------------------------- security
alter table public.story_acts enable row level security;
alter table public.player_story enable row level security;
create policy "story acts readable" on public.story_acts for select to authenticated using (true);
create policy "own story" on public.player_story for select to authenticated using (user_id = auth.uid());
revoke all on public.story_acts, public.player_story from anon, authenticated;
grant select on public.story_acts, public.player_story to authenticated;
revoke execute on function public.claim_story_act(int), public.my_territory(), public.export_my_data() from public, anon;
grant execute on function public.claim_story_act(int), public.my_territory(), public.export_my_data() to authenticated;

-- SIDEQUEST · Achievements & titles
-- Unlocks are derived only from data the server already owns and are granted exactly once per player
-- (primary key on player_achievements, deterministic credit source id). Triggers on the tables that move
-- a metric re-check the affected players inside the same transaction. Titles can only be worn once earned.

-- ---------- catalog ----------
create table public.achievements (
  id text primary key,
  name text not null,
  description text not null,
  metric text not null check (metric in ('missions','crewDone','sentDone','quests','questDays','level','crew','duo','explored','items','skills')),
  goal int not null check (goal > 0),
  tier text not null check (tier in ('bronze','silver','gold','legend')),
  credits int not null check (credits >= 0),
  title text check (title is null or char_length(title) between 2 and 24),
  sort int not null default 0
);

-- generated from src/game/achievements.ts (achievements.test.ts checks both stay equal)
insert into public.achievements (id, name, description, metric, goal, tier, credits, title, sort) values
  ('first-job', 'Erster Job', 'Schließe deine erste belohnte Mission ab.', 'missions', 1, 'bronze', 25, null, 0),
  ('hustler', 'Macher', 'Schließe 10 Missionen ab.', 'missions', 10, 'bronze', 50, 'Macher', 1),
  ('professional', 'Profi', 'Schließe 25 Missionen ab.', 'missions', 25, 'silver', 100, 'Profi', 2),
  ('kingpin', 'Kingpin', 'Schließe 50 Missionen ab.', 'missions', 50, 'gold', 200, 'Kingpin', 3),
  ('city-legend', 'Stadtlegende', 'Schließe 100 Missionen ab.', 'missions', 100, 'gold', 400, 'Stadtlegende', 4),
  ('mythos', 'Mythos', 'Schließe 250 Missionen ab.', 'missions', 250, 'legend', 800, 'Mythos', 5),
  ('favor', 'Gefallen getan', 'Erledige eine Mission, die dir jemand geschickt hat.', 'crewDone', 1, 'bronze', 25, null, 6),
  ('reliable', 'Verlässlich', 'Erledige 10 Missionen aus deiner Crew.', 'crewDone', 10, 'silver', 100, 'Verlässlich', 7),
  ('right-hand', 'Rechte Hand', 'Erledige 50 Missionen aus deiner Crew.', 'crewDone', 50, 'gold', 300, 'Rechte Hand', 8),
  ('dispatcher', 'Auftraggeber', 'Jemand erledigt eine Mission von dir.', 'sentDone', 1, 'bronze', 25, null, 9),
  ('boss', 'Boss', '10 deiner Missionen wurden erledigt.', 'sentDone', 10, 'silver', 100, 'Boss', 10),
  ('godfather', 'Pate', '50 deiner Missionen wurden erledigt.', 'sentDone', 50, 'gold', 300, 'Pate', 11),
  ('routine', 'Routine', 'Hake deine erste Quest ab.', 'quests', 1, 'bronze', 15, null, 12),
  ('grinder', 'Grinder', 'Hake 50 Quests ab.', 'quests', 50, 'silver', 100, 'Grinder', 13),
  ('machine', 'Maschine', 'Hake 250 Quests ab.', 'quests', 250, 'gold', 300, 'Maschine', 14),
  ('week-one', 'Erste Woche', 'An 7 verschiedenen Tagen Quests erledigt.', 'questDays', 7, 'bronze', 50, null, 15),
  ('habit', 'Gewohnheitstier', 'An 30 verschiedenen Tagen Quests erledigt.', 'questDays', 30, 'silver', 150, 'Gewohnheitstier', 16),
  ('iron-will', 'Eiserner Wille', 'An 100 verschiedenen Tagen Quests erledigt.', 'questDays', 100, 'gold', 400, 'Eiserner Wille', 17),
  ('year-round', 'Ganzjährig', 'An 365 verschiedenen Tagen Quests erledigt.', 'questDays', 365, 'legend', 1000, 'Unaufhaltsam', 18),
  ('lvl-5', 'Aufsteiger', 'Erreiche Level 5.', 'level', 5, 'bronze', 50, null, 19),
  ('lvl-10', 'Bekanntes Gesicht', 'Erreiche Level 10.', 'level', 10, 'silver', 100, 'Bekanntes Gesicht', 20),
  ('lvl-20', 'Big Shot', 'Erreiche Level 20.', 'level', 20, 'gold', 250, 'Big Shot', 21),
  ('lvl-30', 'Ikone', 'Erreiche Level 30.', 'level', 30, 'legend', 500, 'Ikone', 22),
  ('plus-one', 'Plus Eins', 'Verbinde dich mit deinem ersten Crew-Mitglied.', 'crew', 1, 'bronze', 25, null, 23),
  ('squad', 'Squad', 'Hab 5 Leute in deiner Crew.', 'crew', 5, 'silver', 100, 'Squad Leader', 24),
  ('network', 'Netzwerker', 'Hab 10 Leute in deiner Crew.', 'crew', 10, 'gold', 200, 'Netzwerker', 25),
  ('duo-3', 'Eingespielt', 'Erreiche Duo-Level 3 mit jemandem.', 'duo', 3, 'bronze', 50, null, 26),
  ('duo-5', 'Blindes Verständnis', 'Erreiche Duo-Level 5 mit jemandem.', 'duo', 5, 'silver', 150, 'Komplize', 27),
  ('duo-10', 'Unzertrennlich', 'Erreiche Duo-Level 10 mit jemandem.', 'duo', 10, 'gold', 400, 'Unzertrennlich', 28),
  ('pin-drop', 'Revier markiert', 'Check dich zum ersten Mal per GPS an einem Missionsort ein.', 'explored', 1, 'bronze', 25, null, 29),
  ('local', 'Ortskundig', 'Per GPS-Check-in an 10 verschiedenen Orten gewesen.', 'explored', 10, 'silver', 150, 'Ortskundig', 30),
  ('cartographer', 'Kartograf', 'Per GPS-Check-in an 25 verschiedenen Orten gewesen.', 'explored', 25, 'gold', 400, 'Kartograf', 31),
  ('fresh-fit', 'Neuer Look', 'Kauf dein erstes Teil im Shop.', 'items', 1, 'bronze', 15, null, 32),
  ('drip', 'Drip', 'Besitze 10 gekaufte Teile.', 'items', 10, 'silver', 75, 'Drip Lord', 33),
  ('collector', 'Sammler', 'Besitze 30 gekaufte Teile.', 'items', 30, 'gold', 200, 'Sammler', 34),
  ('all-rounder', 'Allrounder', 'Sammle XP in allen 7 Skills.', 'skills', 7, 'silver', 150, 'Allrounder', 35);

create table public.player_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id text not null references public.achievements(id),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

alter table public.profiles add column title text references public.achievements(id);

alter table public.credit_transactions drop constraint credit_transactions_source_type_check;
alter table public.credit_transactions add constraint credit_transactions_source_type_check
  check (source_type in ('mission','self_mission','quest','shop','achievement'));

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('mission_new','mission_update','mission_complete','level_up','connection_request','connection_accepted','duo_level','achievement'));

alter table public.user_settings alter column notification_prefs set default
  '{"mission_new":true,"mission_update":true,"message":true,"mission_complete":true,"level_up":true,"connection":true,"duo_level":true,"achievement":true}';
update public.user_settings set notification_prefs = notification_prefs || '{"achievement":true}' where not notification_prefs ? 'achievement';

-- ---------- metrics ----------
create or replace function public.achievement_stats(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'missions', coalesce((select missions_completed from public.profiles where id = p_user), 0),
    -- only rewarded (xp > 0) completions count: daily caps make farming pointless
    'crewDone', (select count(*) from public.mission_completions where user_id = p_user and creator_id <> p_user and xp > 0),
    'sentDone', (select count(*) from public.mission_completions where creator_id = p_user and user_id <> p_user and xp > 0),
    'quests', (select count(*) from public.quest_completions where user_id = p_user and xp > 0),
    'questDays', (select count(distinct done_on) from public.quest_completions where user_id = p_user and xp > 0),
    'level', coalesce((select public.level_for_xp(xp_total) from public.profiles where id = p_user), 1),
    'crew', (select count(*) from public.connections where status = 'accepted' and p_user in (requester_id, addressee_id)),
    'duo', coalesce((select max(public.duo_level_for(bond_points)) from public.connections
                     where status = 'accepted' and p_user in (requester_id, addressee_id)), 0),
    -- distinct ~200 m cells with a verified GPS check-in on a rewarded mission
    'explored', (select count(distinct round(((a.proof->>'lat')::float8 / 0.002)::numeric)::text || ':' || round(((a.proof->>'lng')::float8 / 0.002)::numeric)::text)
                 from public.mission_completions c join public.mission_assignments a on a.id = c.assignment_id
                 where c.user_id = p_user and c.xp > 0 and a.proof ? 'lat'),
    'items', (select count(*) from public.player_items where user_id = p_user),
    'skills', (select count(*) from public.player_skills where user_id = p_user and xp > 0)
  )
$$;

-- ---------- granting ----------
create or replace function public.check_achievements(p_user uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  st jsonb; r public.achievements; n int := 0; bal bigint;
begin
  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then return 0; end if;
  st := public.achievement_stats(p_user);
  for r in
    select a.* from public.achievements a
    where (st->>a.metric)::int >= a.goal
      and not exists (select 1 from public.player_achievements pa where pa.user_id = p_user and pa.achievement_id = a.id)
    order by a.sort
  loop
    insert into public.player_achievements (user_id, achievement_id) values (p_user, r.id) on conflict do nothing;
    continue when not found;  -- someone else's transaction granted it a moment ago
    if r.credits > 0 then
      update public.profiles set credits = credits + r.credits where id = p_user returning credits into bal;
      insert into public.credit_transactions (user_id, amount, balance_after, source_type, source_id, reason)
      values (p_user, r.credits, bal, 'achievement', md5(p_user::text || ':' || r.id)::uuid, 'Erfolg: ' || r.name);
    end if;
    perform public.notify(p_user, 'achievement', 'Erfolg freigeschaltet',
      r.name || case when r.title is not null then ' · Titel „' || r.title || '“' else '' end,
      jsonb_build_object('achievement_id', r.id, 'credits', r.credits, 'title', r.title));
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.achievements_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  case tg_table_name
    when 'profiles' then perform public.check_achievements(new.id);
    when 'mission_completions' then perform public.check_achievements(new.user_id); perform public.check_achievements(new.creator_id);
    when 'quest_completions' then perform public.check_achievements(new.user_id);
    when 'connections' then perform public.check_achievements(new.requester_id); perform public.check_achievements(new.addressee_id);
    when 'player_items' then perform public.check_achievements(new.user_id);
    when 'player_skills' then perform public.check_achievements(new.user_id);
  end case;
  return null;
end $$;

create trigger profiles_achievements after update of xp_total, missions_completed on public.profiles
  for each row when (old.xp_total is distinct from new.xp_total or old.missions_completed is distinct from new.missions_completed)
  execute function public.achievements_trigger();
create trigger mission_completions_achievements after insert on public.mission_completions
  for each row execute function public.achievements_trigger();
create trigger quest_completions_achievements after insert on public.quest_completions
  for each row execute function public.achievements_trigger();
create trigger connections_achievements after insert or update of status, bond_points on public.connections
  for each row execute function public.achievements_trigger();
create trigger player_items_achievements after insert on public.player_items
  for each row execute function public.achievements_trigger();
create trigger player_skills_achievements after insert or update of xp on public.player_skills
  for each row execute function public.achievements_trigger();

-- ---------- titles ----------
create or replace function public.check_title() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.title is not null and not exists (
    select 1 from public.player_achievements pa join public.achievements a on a.id = pa.achievement_id
    where pa.user_id = new.id and pa.achievement_id = new.title and a.title is not null
  ) then
    raise exception 'Titel noch nicht freigeschaltet';
  end if;
  return new;
end $$;
create trigger profiles_title_check before insert or update of title on public.profiles
  for each row execute function public.check_title();

-- ---------- client API ----------
create or replace function public.my_achievement_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select public.achievement_stats(public.require_uid())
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
    'achievements', (select coalesce(jsonb_agg(a), '[]') from public.player_achievements a where user_id = auth.uid())
  )
$$;

-- ---------- security ----------
alter table public.achievements enable row level security;
alter table public.player_achievements enable row level security;
create policy "achievement catalog readable" on public.achievements for select to authenticated using (true);
create policy "own achievements" on public.player_achievements for select to authenticated using (user_id = auth.uid());
revoke all on public.achievements, public.player_achievements from anon;
revoke insert, update, delete on public.achievements, public.player_achievements from authenticated;
grant select on public.achievements, public.player_achievements to authenticated;
grant update (title) on public.profiles to authenticated;

revoke execute on function public.achievement_stats(uuid), public.check_achievements(uuid),
  public.achievements_trigger(), public.check_title() from public, anon, authenticated;
revoke execute on function public.my_achievement_stats() from public, anon;
grant execute on function public.my_achievement_stats(), public.export_my_data() to authenticated;

alter publication supabase_realtime add table public.player_achievements;

-- existing players get what they already earned
select public.check_achievements(id) from public.profiles;

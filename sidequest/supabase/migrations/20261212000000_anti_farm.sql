-- SIDEQUEST · Anti-farming
-- Daily caps used to limit XP only; counters (missions completed, unlocks, achievements) still moved for
-- capped zero-XP completions, so scripted mini missions could farm progress. Now:
--   * at most `selfMissionsPerDay` rewarded self-made missions and `questsPerDay` rewarded quest check-ins per day
--   * counters only move for rewarded completions
--   * at most `missionsCreatedPerDay` new missions per creator and day (spam brake)

update public.game_config
set value = jsonb_set(jsonb_set(jsonb_set(value,
  '{caps,selfMissionsPerDay}', '5'), '{caps,questsPerDay}', '12'), '{caps,missionsCreatedPerDay}', '40')
where key = 'balance';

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
    -- only a few self-made missions per day are rewarded (and count as progress), however small they are
    select count(*) into peer_count from public.mission_completions
    where user_id = a.assignee_id and creator_id = a.assignee_id and xp > 0
      and (created_at at time zone (select timezone from public.user_settings where user_id = a.assignee_id))::date = public.user_today(a.assignee_id);
    if peer_count >= (public.cfg()->'caps'->>'selfMissionsPerDay')::int then
      v_xp := 0; v_credits := 0; v_capped := true;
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

  -- progress counters only move for rewarded completions: capped ones can't be farmed for unlocks
  if v_xp > 0 then
    update public.profiles set missions_completed = missions_completed + 1 where id = a.assignee_id;
  end if;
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
        perform public.notify(m.creator_id, 'duo_level', 'Duo-Level gestiegen', 'Duo-Level ' || duo_after || ' mit ' || public.player_name(a.assignee_id),
          jsonb_build_object('connection_id', conn.id, 'level', duo_after));
        perform public.notify(a.assignee_id, 'duo_level', 'Duo-Level gestiegen', 'Duo-Level ' || duo_after || ' mit ' || public.player_name(m.creator_id),
          jsonb_build_object('connection_id', conn.id, 'level', duo_after));
      end if;
    end if;
    perform public.notify(m.creator_id, 'mission_update', 'Mission geschafft',
      public.player_name(a.assignee_id) || ' hat „' || m.title || '“ abgeschlossen', jsonb_build_object('mission_id', m.id, 'assignment_id', a.id));
    perform public.system_message(m.creator_id, a.assignee_id, 'MISSION COMPLETE · ' || m.title, m.id);
  end if;

  result := jsonb_build_object(
    'xp', v_xp, 'credits', v_credits, 'bond', v_bond, 'capped', v_capped,
    'levelBefore', lv->'levelBefore', 'levelAfter', lv->'levelAfter', 'xpTotal', lv->'xpTotal',
    'duoLevelBefore', duo_before, 'duoLevelAfter', duo_after, 'connectionId', conn.id,
    'title', m.title, 'creatorNote', p_creator_note, 'creatorId', m.creator_id,
    'missionId', m.id, 'assignmentId', a.id);
  perform public.notify(a.assignee_id, 'mission_complete', 'Mission geschafft', m.title, result);
  return result;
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
  if (select count(*) from public.quest_completions where user_id = uid and done_on = today and xp > 0)
     >= (public.cfg()->'caps'->>'questsPerDay')::int then
    v_xp := 0; v_credits := 0; v_capped := true;
  end if;

  insert into public.quest_completions (quest_id, user_id, done_on, value, xp, credits, capped)
  values (q.id, uid, today, p_value, v_xp, v_credits, v_capped) returning id into cid;
  lv := public.book_rewards(uid, v_xp, v_credits, 'quest', cid, 'Daily Quest: ' || q.title);
  perform public.add_skill_xp(uid, q.skills, v_xp);

  res := jsonb_build_object('xp', v_xp, 'credits', v_credits, 'bond', 0, 'capped', v_capped,
    'levelBefore', lv->'levelBefore', 'levelAfter', lv->'levelAfter', 'xpTotal', lv->'xpTotal', 'title', q.title);
  return res;
end $$;

create or replace function public.check_mission_rate() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; lim int := (public.cfg()->'caps'->>'missionsCreatedPerDay')::int;
begin
  select count(*) into n from public.missions
  where creator_id = new.creator_id
    and (created_at at time zone coalesce((select timezone from public.user_settings where user_id = new.creator_id), 'Europe/Berlin'))::date
        = public.user_today(new.creator_id);
  if n >= lim then
    raise exception 'Tageslimit erreicht: höchstens % neue Missionen pro Tag', lim;
  end if;
  return new;
end $$;
create trigger missions_rate_limit before insert on public.missions
  for each row execute function public.check_mission_rate();

-- recount from rewarded completions only
update public.profiles p set missions_completed = (
  select count(*) from public.mission_completions c where c.user_id = p.id and c.xp > 0);

revoke execute on function public.grant_mission_rewards(uuid, text), public.check_mission_rate() from public, anon, authenticated;
revoke execute on function public.complete_quest(uuid, numeric) from public, anon;
grant execute on function public.complete_quest(uuid, numeric) to authenticated;

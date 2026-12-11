-- SIDEQUEST · Privacy settings enforced on the server
-- discoverable:     others can send a crew request with your player code
-- accept_missions:  your crew can send you missions (your own missions always work)

alter table public.user_settings
  add column discoverable boolean not null default true,
  add column accept_missions boolean not null default true;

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
  -- hidden players answer exactly like an unknown code
  if not coalesce((select discoverable from public.user_settings where user_id = target), true) then
    raise exception 'Code ungültig';
  end if;
  insert into public.connections (requester_id, addressee_id, type) values (uid, target, p_type) returning * into existing;
  perform public.notify(target, 'connection_request', 'Neue Crew-Anfrage', public.player_name(uid) || ' möchte sich verbinden',
    jsonb_build_object('connection_id', existing.id));
  return jsonb_build_object('status', 'pending', 'id', existing.id);
end $$;

create or replace function public.check_accept_missions() returns trigger
language plpgsql security definer set search_path = public as $$
declare creator uuid;
begin
  select creator_id into creator from public.missions where id = new.mission_id;
  if new.assignee_id <> creator
     and not coalesce((select accept_missions from public.user_settings where user_id = new.assignee_id), true) then
    raise exception '% nimmt gerade keine Missionen an', public.player_name(new.assignee_id);
  end if;
  return new;
end $$;

create trigger mission_assignments_accept before insert on public.mission_assignments
for each row execute function public.check_accept_missions();

revoke execute on function public.check_accept_missions() from public, anon, authenticated;

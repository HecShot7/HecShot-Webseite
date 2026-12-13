-- =====================================================================
-- SIDEQUEST – shared cache for OpenStreetMap lookups
--
-- The edge function `osm-proxy` answers hotspot, search and reverse-geocode
-- requests for signed-in players. Results are cached here and shared by all
-- players, so the public Overpass/Nominatim services see a fraction of the
-- traffic, and each player is rate limited. Only the service role can touch
-- these tables; nothing about who asked is stored with a cached answer.
-- =====================================================================

create table public.osm_cache (
  key text primary key check (char_length(key) <= 300),
  body jsonb not null,
  expires_at timestamptz not null
);

create table public.osm_request_log (
  user_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now()
);
create index osm_request_log_idx on public.osm_request_log (user_id, at desc);

-- true if the player may make another lookup now (and counts it)
create or replace function public.osm_rate_ok(p_user uuid, p_per_minute int default 20, p_per_day int default 400)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.osm_request_log where user_id = p_user and at > now() - interval '1 minute') >= p_per_minute
     or (select count(*) from public.osm_request_log where user_id = p_user and at > now() - interval '1 day') >= p_per_day then
    return false;
  end if;
  insert into public.osm_request_log (user_id) values (p_user);
  -- keep the log short: one day is all the limits need
  if random() < 0.02 then
    delete from public.osm_request_log where at < now() - interval '1 day';
    delete from public.osm_cache where expires_at < now();
  end if;
  return true;
end $$;

alter table public.osm_cache enable row level security;
alter table public.osm_request_log enable row level security;
revoke all on public.osm_cache, public.osm_request_log from anon, authenticated;
grant select, insert, update, delete on public.osm_cache to service_role;
revoke execute on function public.osm_rate_ok(uuid, int, int) from public, anon, authenticated;
grant execute on function public.osm_rate_ok(uuid, int, int) to service_role;

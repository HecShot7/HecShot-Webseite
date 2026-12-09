-- SIDEQUEST · Wardrobe & Shop
-- Every piece a character wears is an item. Starter items are free; the rest is bought with Credits
-- and may require a level, completed missions or a duo level. Purchases are atomic and server-side;
-- a trigger makes sure a profile only wears items its owner may wear.

-- ---------- catalog ----------
create table public.shop_items (
  id text primary key,
  slot text not null check (slot in ('skin','eyes','hair','hairColor','beard','top','head','face','neck','scene')),
  name text not null,
  price int not null check (price >= 0),
  rarity text not null check (rarity in ('basic','common','rare','epic','legendary')),
  min_level int not null default 1 check (min_level >= 1),
  min_missions int not null default 0 check (min_missions >= 0),
  min_duo_level int not null default 0 check (min_duo_level >= 0),
  sort int not null default 0,
  active boolean not null default true
);

-- generated from src/game/wardrobe.ts (wardrobe.test.ts checks both stay equal)
insert into public.shop_items (id, slot, name, price, rarity, min_level, min_missions, min_duo_level, sort) values
  ('skin-1', 'skin', 'Hell', 0, 'basic', 1, 0, 0, 0),
  ('skin-2', 'skin', 'Rosé', 0, 'basic', 1, 0, 0, 1),
  ('skin-3', 'skin', 'Gold', 0, 'basic', 1, 0, 0, 2),
  ('skin-4', 'skin', 'Bronze', 0, 'basic', 1, 0, 0, 3),
  ('skin-5', 'skin', 'Kakao', 0, 'basic', 1, 0, 0, 4),
  ('skin-6', 'skin', 'Espresso', 0, 'basic', 1, 0, 0, 5),
  ('skin-7', 'skin', 'Pfirsich', 0, 'basic', 1, 0, 0, 6),
  ('skin-8', 'skin', 'Mokka', 0, 'basic', 1, 0, 0, 7),
  ('eyes-classic', 'eyes', 'Klassisch', 0, 'basic', 1, 0, 0, 8),
  ('eyes-happy', 'eyes', 'Gute Laune', 0, 'basic', 1, 0, 0, 9),
  ('eyes-chill', 'eyes', 'Chillig', 0, 'basic', 1, 0, 0, 10),
  ('eyes-focus', 'eyes', 'Fokus', 0, 'basic', 1, 0, 0, 11),
  ('eyes-star', 'eyes', 'Sternenblick', 300, 'rare', 5, 0, 0, 12),
  ('eyes-neon', 'eyes', 'Neon-Blick', 700, 'epic', 12, 0, 0, 13),
  ('hair-buzz', 'hair', 'Buzz', 0, 'basic', 1, 0, 0, 14),
  ('hair-side', 'hair', 'Seitenscheitel', 0, 'basic', 1, 0, 0, 15),
  ('hair-curls', 'hair', 'Locken', 0, 'basic', 1, 0, 0, 16),
  ('hair-long', 'hair', 'Lang', 0, 'basic', 1, 0, 0, 17),
  ('hair-bun', 'hair', 'Dutt', 0, 'basic', 1, 0, 0, 18),
  ('hair-mohawk', 'hair', 'Iro', 0, 'basic', 1, 0, 0, 19),
  ('hair-none', 'hair', 'Glatze', 0, 'basic', 1, 0, 0, 20),
  ('hair-undercut', 'hair', 'Undercut', 120, 'common', 1, 0, 0, 21),
  ('hair-afro', 'hair', 'Afro', 150, 'common', 1, 0, 0, 22),
  ('hair-ponytail', 'hair', 'Pferdeschwanz', 150, 'common', 1, 0, 0, 23),
  ('hair-flattop', 'hair', 'Flat Top', 260, 'rare', 3, 0, 0, 24),
  ('hair-spacebuns', 'hair', 'Space Buns', 320, 'rare', 5, 0, 0, 25),
  ('hair-wolf', 'hair', 'Wolf Cut', 380, 'rare', 8, 0, 0, 26),
  ('hair-pompadour', 'hair', 'Pompadour', 800, 'epic', 15, 0, 0, 27),
  ('hc-black', 'hairColor', 'Schwarz', 0, 'basic', 1, 0, 0, 28),
  ('hc-brown', 'hairColor', 'Braun', 0, 'basic', 1, 0, 0, 29),
  ('hc-blonde', 'hairColor', 'Blond', 0, 'basic', 1, 0, 0, 30),
  ('hc-pink', 'hairColor', 'Vice Pink', 0, 'basic', 1, 0, 0, 31),
  ('hc-violet', 'hairColor', 'Neon Violet', 0, 'basic', 1, 0, 0, 32),
  ('hc-white', 'hairColor', 'Platin', 0, 'basic', 1, 0, 0, 33),
  ('hc-red', 'hairColor', 'Feuerrot', 90, 'common', 1, 0, 0, 34),
  ('hc-mint', 'hairColor', 'Mint', 90, 'common', 1, 0, 0, 35),
  ('hc-cyan', 'hairColor', 'Ocean Cyan', 220, 'rare', 4, 0, 0, 36),
  ('hc-gold', 'hairColor', 'Blattgold', 600, 'epic', 10, 0, 0, 37),
  ('hc-sunset', 'hairColor', 'Sunset Fade', 1500, 'legendary', 20, 0, 0, 38),
  ('beard-none', 'beard', 'Ohne', 0, 'basic', 1, 0, 0, 39),
  ('beard-stubble', 'beard', 'Dreitagebart', 0, 'basic', 1, 0, 0, 40),
  ('beard-moustache', 'beard', 'Schnurrbart', 80, 'common', 1, 0, 0, 41),
  ('beard-goatee', 'beard', 'Ziegenbart', 100, 'common', 1, 0, 0, 42),
  ('beard-full', 'beard', 'Vollbart', 240, 'rare', 3, 0, 0, 43),
  ('top-jacket', 'top', 'Jacke', 0, 'basic', 1, 0, 0, 44),
  ('top-hoodie', 'top', 'Hoodie', 0, 'basic', 1, 0, 0, 45),
  ('top-tank', 'top', 'Tank', 0, 'basic', 1, 0, 0, 46),
  ('top-shirt', 'top', 'Hemd', 0, 'basic', 1, 0, 0, 47),
  ('top-tee', 'top', 'Sunset Tee', 100, 'common', 1, 0, 0, 48),
  ('top-bomber', 'top', 'Bomberjacke', 180, 'common', 1, 0, 0, 49),
  ('top-track', 'top', 'Trainingsjacke', 300, 'rare', 3, 0, 0, 50),
  ('top-hawaii', 'top', 'Palmenhemd', 350, 'rare', 4, 0, 0, 51),
  ('top-leather', 'top', 'Lederjacke', 420, 'rare', 6, 0, 0, 52),
  ('top-suit', 'top', 'Night Suit', 900, 'epic', 12, 0, 0, 53),
  ('top-racer', 'top', 'Neon Racer', 1100, 'epic', 15, 0, 0, 54),
  ('top-gold', 'top', 'Goldenes Sakko', 2500, 'legendary', 25, 0, 0, 55),
  ('top-crew', 'top', 'Crew-Trikot', 0, 'rare', 1, 0, 3, 56),
  ('top-mvp', 'top', 'MVP-Trikot', 0, 'epic', 1, 25, 0, 57),
  ('head-none', 'head', 'Ohne', 0, 'basic', 1, 0, 0, 58),
  ('head-cap', 'head', 'Cap', 0, 'basic', 1, 0, 0, 59),
  ('head-phones', 'head', 'Kopfhörer', 0, 'basic', 1, 0, 0, 60),
  ('head-beanie', 'head', 'Beanie', 90, 'common', 1, 0, 0, 61),
  ('head-bandana', 'head', 'Bandana', 110, 'common', 1, 0, 0, 62),
  ('head-bucket', 'head', 'Bucket Hat', 260, 'rare', 4, 0, 0, 63),
  ('head-visor', 'head', 'Neon-Visor', 750, 'epic', 10, 0, 0, 64),
  ('head-crown', 'head', 'Krone', 3000, 'legendary', 30, 0, 0, 65),
  ('face-none', 'face', 'Ohne', 0, 'basic', 1, 0, 0, 66),
  ('face-shades', 'face', 'Sonnenbrille', 0, 'basic', 1, 0, 0, 67),
  ('face-round', 'face', 'Rundbrille', 120, 'common', 1, 0, 0, 68),
  ('face-heart', 'face', 'Herzbrille', 280, 'rare', 3, 0, 0, 69),
  ('face-aviator', 'face', 'Aviator', 300, 'rare', 5, 0, 0, 70),
  ('face-led', 'face', 'LED-Brille', 850, 'epic', 14, 0, 0, 71),
  ('neck-none', 'neck', 'Ohne', 0, 'basic', 1, 0, 0, 72),
  ('neck-chain', 'neck', 'Kette', 0, 'basic', 1, 0, 0, 73),
  ('neck-scarf', 'neck', 'Schal', 140, 'common', 1, 0, 0, 74),
  ('neck-palm', 'neck', 'Palmen-Anhänger', 260, 'rare', 4, 0, 0, 75),
  ('neck-gold', 'neck', 'Dicke Goldkette', 1000, 'epic', 12, 0, 0, 76),
  ('scene-dusk', 'scene', 'Dämmerung', 0, 'basic', 1, 0, 0, 77),
  ('scene-peach', 'scene', 'Pfirsich', 0, 'basic', 1, 0, 0, 78),
  ('scene-violet', 'scene', 'Violett', 0, 'basic', 1, 0, 0, 79),
  ('scene-mint', 'scene', 'Mint', 0, 'basic', 1, 0, 0, 80),
  ('scene-gold', 'scene', 'Goldstunde', 0, 'basic', 1, 0, 0, 81),
  ('scene-night', 'scene', 'Nacht', 0, 'basic', 1, 0, 0, 82),
  ('scene-palms', 'scene', 'Palmen-Sunset', 350, 'rare', 3, 0, 0, 83),
  ('scene-skyline', 'scene', 'Skyline', 400, 'rare', 6, 0, 0, 84),
  ('scene-grid', 'scene', 'Neon-Grid', 900, 'epic', 10, 0, 0, 85),
  ('scene-duo', 'scene', 'Duo-Sunset', 0, 'epic', 1, 0, 5, 86),
  ('scene-legend', 'scene', 'Hall of Fame', 2000, 'legendary', 30, 0, 0, 87)
on conflict (id) do update set slot = excluded.slot, name = excluded.name, price = excluded.price, rarity = excluded.rarity,
  min_level = excluded.min_level, min_missions = excluded.min_missions, min_duo_level = excluded.min_duo_level, sort = excluded.sort;

-- ---------- ownership ----------
create table public.player_items (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null references public.shop_items(id),
  price_paid int not null check (price_paid >= 0),
  acquired_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.credit_transactions drop constraint credit_transactions_source_type_check;
alter table public.credit_transactions add constraint credit_transactions_source_type_check
  check (source_type in ('mission','self_mission','quest','shop'));

-- ---------- rules ----------
create or replace function public.item_unlocked(p_user uuid, i public.shop_items) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select public.level_for_xp(p.xp_total) >= i.min_level
       and p.missions_completed >= i.min_missions
       and (i.min_duo_level = 0 or exists (
             select 1 from public.connections c
             where c.status = 'accepted' and p_user in (c.requester_id, c.addressee_id)
               and public.duo_level_for(c.bond_points) >= i.min_duo_level))
    from public.profiles p where p.id = p_user), false)
$$;

create or replace function public.can_wear(p_user uuid, p_item text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.player_items where user_id = p_user and item_id = p_item)
      or exists (select 1 from public.shop_items i where i.id = p_item and i.price = 0 and i.active
                 and ((i.min_level <= 1 and i.min_missions = 0 and i.min_duo_level = 0) or public.item_unlocked(p_user, i)))
$$;

-- ---------- legacy avatars (numeric indices from before the wardrobe) ----------
create or replace function public.avatar_from_legacy(a jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare acc int := coalesce((a->>'accessory')::int, 0);
begin
  if not (a ? 'outfit') then return a; end if;
  return jsonb_build_object(
    'skin', 'skin-' || (coalesce((a->>'skin')::int, 2) % 6 + 1),
    'eyes', 'eyes-classic',
    'hair', (array['hair-buzz','hair-side','hair-curls','hair-long','hair-bun','hair-mohawk','hair-none'])[coalesce((a->>'hair')::int, 1) % 7 + 1],
    'hairColor', (array['hc-black','hc-brown','hc-blonde','hc-pink','hc-violet','hc-white'])[coalesce((a->>'hairColor')::int, 0) % 6 + 1],
    'beard', 'beard-none',
    'top', (array['top-jacket','top-hoodie','top-tank','top-shirt'])[coalesce((a->>'outfit')::int, 0) % 4 + 1],
    'head', case acc when 2 then 'head-cap' when 3 then 'head-phones' else 'head-none' end,
    'face', case acc when 1 then 'face-shades' else 'face-none' end,
    'neck', case acc when 4 then 'neck-chain' else 'neck-none' end,
    'scene', (array['scene-dusk','scene-peach','scene-violet','scene-mint','scene-gold','scene-night'])[coalesce((a->>'bg')::int, 0) % 6 + 1]
  );
end $$;

update public.profiles set avatar = public.avatar_from_legacy(avatar) where avatar ? 'outfit';
alter table public.profiles alter column avatar set default
  '{"skin":"skin-3","eyes":"eyes-classic","hair":"hair-side","hairColor":"hc-black","beard":"beard-none","top":"top-jacket","head":"head-none","face":"face-none","neck":"neck-none","scene":"scene-dusk"}';

-- a profile may only wear what its owner owns or may wear for free; pieces already worn stay allowed
create or replace function public.check_avatar() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  e record;
  slots text[] := array['skin','eyes','hair','hairColor','beard','top','head','face','neck','scene'];
begin
  new.avatar := public.avatar_from_legacy(new.avatar);
  if jsonb_typeof(new.avatar) <> 'object'
     or (select count(*) from jsonb_object_keys(new.avatar)) <> cardinality(slots)
     or exists (select 1 from jsonb_each(new.avatar) x where not (x.key = any(slots)) or jsonb_typeof(x.value) <> 'string') then
    raise exception 'Ungültiger Charakter';
  end if;
  for e in select key, value #>> '{}' as item from jsonb_each(new.avatar) loop
    if not exists (select 1 from public.shop_items where id = e.item and slot = e.key) then
      raise exception 'Unbekanntes Item: %', e.item;
    end if;
    if tg_op = 'UPDATE' and old.avatar ->> e.key = e.item then continue; end if;
    if not public.can_wear(new.id, e.item) then
      raise exception '„%“ gehört dir noch nicht', (select name from public.shop_items where id = e.item);
    end if;
  end loop;
  return new;
end $$;

create trigger profiles_avatar_check before insert or update of avatar on public.profiles
for each row execute function public.check_avatar();

-- ---------- purchase ----------
create or replace function public.buy_item(p_item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.require_uid();
  i public.shop_items;
  bal bigint;
begin
  select * into i from public.shop_items where id = p_item and active;
  if not found then raise exception 'Item nicht gefunden'; end if;
  if i.price = 0 then raise exception 'Dieses Item kann man nicht kaufen'; end if;
  perform 1 from public.profiles where id = uid for update;  -- serialises purchases per player
  if exists (select 1 from public.player_items where user_id = uid and item_id = i.id) then
    raise exception 'Gehört dir schon';
  end if;
  if not public.item_unlocked(uid, i) then raise exception 'Noch gesperrt'; end if;
  update public.profiles set credits = credits - i.price where id = uid and credits >= i.price returning credits into bal;
  if not found then raise exception 'Nicht genug Credits'; end if;
  insert into public.player_items (user_id, item_id, price_paid) values (uid, i.id, i.price);
  insert into public.credit_transactions (user_id, amount, balance_after, source_type, source_id, reason)
  values (uid, -i.price, bal, 'shop', gen_random_uuid(), 'Shop: ' || i.name);
  return jsonb_build_object('credits', bal, 'itemId', i.id);
end $$;

-- ---------- data export now includes the wardrobe ----------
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
    'wardrobe', (select coalesce(jsonb_agg(i), '[]') from public.player_items i where user_id = auth.uid())
  )
$$;

-- ---------- security ----------
alter table public.shop_items enable row level security;
alter table public.player_items enable row level security;
create policy "shop catalog readable" on public.shop_items for select to authenticated using (true);
create policy "own wardrobe" on public.player_items for select to authenticated using (user_id = auth.uid());
revoke all on public.shop_items, public.player_items from anon;
revoke insert, update, delete on public.shop_items, public.player_items from authenticated;
grant select on public.shop_items, public.player_items to authenticated;

revoke execute on function public.item_unlocked(uuid, public.shop_items), public.can_wear(uuid, text),
  public.avatar_from_legacy(jsonb), public.check_avatar(), public.buy_item(text) from public, anon, authenticated;
grant execute on function public.buy_item(text), public.export_my_data() to authenticated;

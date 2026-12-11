-- SIDEQUEST · Character creator 2.0
-- Ten new slots (face shape, build, eye colour, brows, nose, lips, make-up, marks, tattoo, ear) and new pieces.
-- Avatars saved with the old ten slots get the new slots filled with free defaults.

alter table public.shop_items drop constraint shop_items_slot_check;
alter table public.shop_items add constraint shop_items_slot_check check (slot in ('skin','faceShape','build','eyes','eyeColor','brows','nose','lips','makeup','marks','hair','hairColor','beard','top','tattoo','head','face','ear','neck','scene'));

-- the complete catalog, generated from src/game/wardrobe.ts (wardrobe.test.ts checks both stay equal)
insert into public.shop_items (id, slot, name, price, rarity, min_level, min_missions, min_duo_level, sort) values
  ('skin-1', 'skin', 'Hell', 0, 'basic', 1, 0, 0, 0),
  ('skin-2', 'skin', 'Rosé', 0, 'basic', 1, 0, 0, 1),
  ('skin-3', 'skin', 'Gold', 0, 'basic', 1, 0, 0, 2),
  ('skin-4', 'skin', 'Bronze', 0, 'basic', 1, 0, 0, 3),
  ('skin-5', 'skin', 'Kakao', 0, 'basic', 1, 0, 0, 4),
  ('skin-6', 'skin', 'Espresso', 0, 'basic', 1, 0, 0, 5),
  ('skin-7', 'skin', 'Pfirsich', 0, 'basic', 1, 0, 0, 6),
  ('skin-8', 'skin', 'Mokka', 0, 'basic', 1, 0, 0, 7),
  ('shape-oval', 'faceShape', 'Oval', 0, 'basic', 1, 0, 0, 8),
  ('shape-square', 'faceShape', 'Kantig', 0, 'basic', 1, 0, 0, 9),
  ('shape-round', 'faceShape', 'Rund', 0, 'basic', 1, 0, 0, 10),
  ('shape-heart', 'faceShape', 'Herz', 0, 'basic', 1, 0, 0, 11),
  ('shape-long', 'faceShape', 'Schmal', 0, 'basic', 1, 0, 0, 12),
  ('shape-strong', 'faceShape', 'Markant', 0, 'basic', 1, 0, 0, 13),
  ('build-slim', 'build', 'Schlank', 0, 'basic', 1, 0, 0, 14),
  ('build-normal', 'build', 'Normal', 0, 'basic', 1, 0, 0, 15),
  ('build-broad', 'build', 'Breit', 0, 'basic', 1, 0, 0, 16),
  ('build-strong', 'build', 'Kräftig', 0, 'basic', 1, 0, 0, 17),
  ('build-hero', 'build', 'Muskelpaket', 0, 'epic', 1, 40, 0, 18),
  ('eyes-classic', 'eyes', 'Cool', 0, 'basic', 1, 0, 0, 19),
  ('eyes-happy', 'eyes', 'Gute Laune', 0, 'basic', 1, 0, 0, 20),
  ('eyes-chill', 'eyes', 'Chillig', 0, 'basic', 1, 0, 0, 21),
  ('eyes-focus', 'eyes', 'Fokus', 0, 'basic', 1, 0, 0, 22),
  ('eyes-smirk', 'eyes', 'Grinsen', 0, 'basic', 1, 0, 0, 23),
  ('eyes-wink', 'eyes', 'Zwinkern', 0, 'basic', 1, 0, 0, 24),
  ('eyes-boss', 'eyes', 'Boss-Blick', 180, 'common', 2, 0, 0, 25),
  ('eyes-star', 'eyes', 'Sternenblick', 300, 'rare', 5, 0, 0, 26),
  ('eyes-neon', 'eyes', 'Neon-Blick', 700, 'epic', 12, 0, 0, 27),
  ('eye-brown', 'eyeColor', 'Braun', 0, 'basic', 1, 0, 0, 28),
  ('eye-dark', 'eyeColor', 'Dunkel', 0, 'basic', 1, 0, 0, 29),
  ('eye-hazel', 'eyeColor', 'Haselnuss', 0, 'basic', 1, 0, 0, 30),
  ('eye-green', 'eyeColor', 'Grün', 0, 'basic', 1, 0, 0, 31),
  ('eye-blue', 'eyeColor', 'Blau', 0, 'basic', 1, 0, 0, 32),
  ('eye-grey', 'eyeColor', 'Grau', 0, 'basic', 1, 0, 0, 33),
  ('eye-amber', 'eyeColor', 'Bernstein', 120, 'common', 1, 0, 0, 34),
  ('eye-ice', 'eyeColor', 'Eisblau', 260, 'rare', 4, 0, 0, 35),
  ('eye-violet', 'eyeColor', 'Violett', 260, 'rare', 4, 0, 0, 36),
  ('eye-split', 'eyeColor', 'Zweifarbig', 500, 'epic', 8, 0, 0, 37),
  ('eye-pink', 'eyeColor', 'Neon Pink', 650, 'epic', 10, 0, 0, 38),
  ('eye-gold', 'eyeColor', 'Goldauge', 1200, 'legendary', 20, 0, 0, 39),
  ('brow-natural', 'brows', 'Natürlich', 0, 'basic', 1, 0, 0, 40),
  ('brow-thick', 'brows', 'Buschig', 0, 'basic', 1, 0, 0, 41),
  ('brow-thin', 'brows', 'Schmal', 0, 'basic', 1, 0, 0, 42),
  ('brow-straight', 'brows', 'Gerade', 0, 'basic', 1, 0, 0, 43),
  ('brow-arched', 'brows', 'Geschwungen', 0, 'basic', 1, 0, 0, 44),
  ('brow-slit', 'brows', 'Mit Schnitt', 90, 'common', 1, 0, 0, 45),
  ('brow-double', 'brows', 'Doppelschnitt', 180, 'rare', 3, 0, 0, 46),
  ('nose-straight', 'nose', 'Gerade', 0, 'basic', 1, 0, 0, 47),
  ('nose-small', 'nose', 'Klein', 0, 'basic', 1, 0, 0, 48),
  ('nose-wide', 'nose', 'Breit', 0, 'basic', 1, 0, 0, 49),
  ('nose-hook', 'nose', 'Adler', 0, 'basic', 1, 0, 0, 50),
  ('nose-button', 'nose', 'Stups', 0, 'basic', 1, 0, 0, 51),
  ('nose-boxer', 'nose', 'Boxer', 0, 'basic', 1, 0, 0, 52),
  ('lips-natural', 'lips', 'Natürlich', 0, 'basic', 1, 0, 0, 53),
  ('lips-full', 'lips', 'Voll', 0, 'basic', 1, 0, 0, 54),
  ('lips-thin', 'lips', 'Schmal', 0, 'basic', 1, 0, 0, 55),
  ('lips-wide', 'lips', 'Breit', 0, 'basic', 1, 0, 0, 56),
  ('mk-none', 'makeup', 'Ohne', 0, 'basic', 1, 0, 0, 57),
  ('mk-liner', 'makeup', 'Eyeliner', 0, 'basic', 1, 0, 0, 58),
  ('mk-blush', 'makeup', 'Rouge', 0, 'basic', 1, 0, 0, 59),
  ('mk-wing', 'makeup', 'Cat Eye', 80, 'common', 1, 0, 0, 60),
  ('mk-red', 'makeup', 'Rote Lippen', 80, 'common', 1, 0, 0, 61),
  ('mk-smokey', 'makeup', 'Smokey Eyes', 150, 'common', 1, 0, 0, 62),
  ('mk-berry', 'makeup', 'Beerenlippen', 150, 'common', 1, 0, 0, 63),
  ('mk-neon', 'makeup', 'Neon-Liner', 400, 'rare', 5, 0, 0, 64),
  ('mk-glitter', 'makeup', 'Glitzer', 600, 'epic', 9, 0, 0, 65),
  ('mk-war', 'makeup', 'Kriegsbemalung', 900, 'epic', 14, 0, 0, 66),
  ('mk-chrome', 'makeup', 'Chrom-Lippen', 1400, 'legendary', 22, 0, 0, 67),
  ('mark-none', 'marks', 'Ohne', 0, 'basic', 1, 0, 0, 68),
  ('mark-freckles', 'marks', 'Sommersprossen', 0, 'basic', 1, 0, 0, 69),
  ('mark-mole', 'marks', 'Leberfleck', 0, 'basic', 1, 0, 0, 70),
  ('mark-plaster', 'marks', 'Pflaster', 60, 'common', 1, 0, 0, 71),
  ('mark-scar', 'marks', 'Narbe Wange', 150, 'common', 1, 0, 0, 72),
  ('mark-eyescar', 'marks', 'Narbe übers Auge', 350, 'rare', 5, 0, 0, 73),
  ('mark-tear', 'marks', 'Tränen-Tattoo', 500, 'rare', 8, 0, 0, 74),
  ('mark-star', 'marks', 'Stern-Tattoo', 700, 'epic', 11, 0, 0, 75),
  ('hair-buzz', 'hair', 'Buzz', 0, 'basic', 1, 0, 0, 76),
  ('hair-side', 'hair', 'Seitenscheitel', 0, 'basic', 1, 0, 0, 77),
  ('hair-curls', 'hair', 'Locken', 0, 'basic', 1, 0, 0, 78),
  ('hair-long', 'hair', 'Lang', 0, 'basic', 1, 0, 0, 79),
  ('hair-bun', 'hair', 'Dutt', 0, 'basic', 1, 0, 0, 80),
  ('hair-mohawk', 'hair', 'Iro', 0, 'basic', 1, 0, 0, 81),
  ('hair-none', 'hair', 'Glatze', 0, 'basic', 1, 0, 0, 82),
  ('hair-undercut', 'hair', 'Undercut', 120, 'common', 1, 0, 0, 83),
  ('hair-afro', 'hair', 'Afro', 150, 'common', 1, 0, 0, 84),
  ('hair-ponytail', 'hair', 'Pferdeschwanz', 150, 'common', 1, 0, 0, 85),
  ('hair-flattop', 'hair', 'Flat Top', 260, 'rare', 3, 0, 0, 86),
  ('hair-spacebuns', 'hair', 'Space Buns', 320, 'rare', 5, 0, 0, 87),
  ('hair-wolf', 'hair', 'Wolf Cut', 380, 'rare', 8, 0, 0, 88),
  ('hair-pompadour', 'hair', 'Pompadour', 800, 'epic', 15, 0, 0, 89),
  ('hair-fade', 'hair', 'Skin Fade', 0, 'basic', 1, 0, 0, 90),
  ('hair-slick', 'hair', 'Slick Back', 160, 'common', 1, 0, 0, 91),
  ('hair-bob', 'hair', 'Bob', 160, 'common', 1, 0, 0, 92),
  ('hair-braids', 'hair', 'Box Braids', 300, 'rare', 3, 0, 0, 93),
  ('hair-dreads', 'hair', 'Dreads', 300, 'rare', 4, 0, 0, 94),
  ('hc-black', 'hairColor', 'Schwarz', 0, 'basic', 1, 0, 0, 95),
  ('hc-brown', 'hairColor', 'Braun', 0, 'basic', 1, 0, 0, 96),
  ('hc-blonde', 'hairColor', 'Blond', 0, 'basic', 1, 0, 0, 97),
  ('hc-pink', 'hairColor', 'Vice Pink', 0, 'basic', 1, 0, 0, 98),
  ('hc-violet', 'hairColor', 'Neon Violet', 0, 'basic', 1, 0, 0, 99),
  ('hc-white', 'hairColor', 'Platin', 0, 'basic', 1, 0, 0, 100),
  ('hc-red', 'hairColor', 'Feuerrot', 90, 'common', 1, 0, 0, 101),
  ('hc-mint', 'hairColor', 'Mint', 90, 'common', 1, 0, 0, 102),
  ('hc-cyan', 'hairColor', 'Ocean Cyan', 220, 'rare', 4, 0, 0, 103),
  ('hc-gold', 'hairColor', 'Blattgold', 600, 'epic', 10, 0, 0, 104),
  ('hc-sunset', 'hairColor', 'Sunset Fade', 1500, 'legendary', 20, 0, 0, 105),
  ('beard-none', 'beard', 'Ohne', 0, 'basic', 1, 0, 0, 106),
  ('beard-stubble', 'beard', 'Dreitagebart', 0, 'basic', 1, 0, 0, 107),
  ('beard-moustache', 'beard', 'Schnurrbart', 80, 'common', 1, 0, 0, 108),
  ('beard-goatee', 'beard', 'Ziegenbart', 100, 'common', 1, 0, 0, 109),
  ('beard-full', 'beard', 'Vollbart', 240, 'rare', 3, 0, 0, 110),
  ('top-jacket', 'top', 'Jacke', 0, 'basic', 1, 0, 0, 111),
  ('top-hoodie', 'top', 'Hoodie', 0, 'basic', 1, 0, 0, 112),
  ('top-tank', 'top', 'Tank', 0, 'basic', 1, 0, 0, 113),
  ('top-shirt', 'top', 'Hemd', 0, 'basic', 1, 0, 0, 114),
  ('top-tee', 'top', 'Sunset Tee', 100, 'common', 1, 0, 0, 115),
  ('top-bomber', 'top', 'Bomberjacke', 180, 'common', 1, 0, 0, 116),
  ('top-track', 'top', 'Trainingsjacke', 300, 'rare', 3, 0, 0, 117),
  ('top-hawaii', 'top', 'Palmenhemd', 350, 'rare', 4, 0, 0, 118),
  ('top-leather', 'top', 'Lederjacke', 420, 'rare', 6, 0, 0, 119),
  ('top-suit', 'top', 'Night Suit', 900, 'epic', 12, 0, 0, 120),
  ('top-racer', 'top', 'Neon Racer', 1100, 'epic', 15, 0, 0, 121),
  ('top-gold', 'top', 'Goldenes Sakko', 2500, 'legendary', 25, 0, 0, 122),
  ('top-crew', 'top', 'Crew-Trikot', 0, 'rare', 1, 0, 3, 123),
  ('top-mvp', 'top', 'MVP-Trikot', 0, 'epic', 1, 25, 0, 124),
  ('top-turtle', 'top', 'Rollkragen', 120, 'common', 1, 0, 0, 125),
  ('top-denim', 'top', 'Jeansjacke', 200, 'common', 1, 0, 0, 126),
  ('top-vest', 'top', 'Weste', 250, 'common', 2, 0, 0, 127),
  ('top-puffer', 'top', 'Puffer', 380, 'rare', 5, 0, 0, 128),
  ('top-kimono', 'top', 'Seiden-Kimono', 1200, 'epic', 16, 0, 0, 129),
  ('tat-none', 'tattoo', 'Ohne', 0, 'basic', 1, 0, 0, 130),
  ('tat-dots', 'tattoo', 'Punkte', 0, 'basic', 1, 0, 0, 131),
  ('tat-rose', 'tattoo', 'Rose', 200, 'common', 1, 0, 0, 132),
  ('tat-stars', 'tattoo', 'Sterne', 200, 'common', 1, 0, 0, 133),
  ('tat-script', 'tattoo', 'Schriftzug', 350, 'rare', 4, 0, 0, 134),
  ('tat-wings', 'tattoo', 'Flügel', 450, 'rare', 7, 0, 0, 135),
  ('tat-tiger', 'tattoo', 'Tiger', 900, 'epic', 12, 0, 0, 136),
  ('tat-dragon', 'tattoo', 'Drache', 1600, 'legendary', 20, 0, 0, 137),
  ('tat-crew', 'tattoo', 'Crew-Tattoo', 0, 'rare', 1, 0, 4, 138),
  ('head-none', 'head', 'Ohne', 0, 'basic', 1, 0, 0, 139),
  ('head-cap', 'head', 'Cap', 0, 'basic', 1, 0, 0, 140),
  ('head-phones', 'head', 'Kopfhörer', 0, 'basic', 1, 0, 0, 141),
  ('head-beanie', 'head', 'Beanie', 90, 'common', 1, 0, 0, 142),
  ('head-bandana', 'head', 'Bandana', 110, 'common', 1, 0, 0, 143),
  ('head-bucket', 'head', 'Bucket Hat', 260, 'rare', 4, 0, 0, 144),
  ('head-visor', 'head', 'Neon-Visor', 750, 'epic', 10, 0, 0, 145),
  ('head-crown', 'head', 'Krone', 3000, 'legendary', 30, 0, 0, 146),
  ('head-snap', 'head', 'Snapback', 120, 'common', 1, 0, 0, 147),
  ('head-fedora', 'head', 'Fedora', 450, 'rare', 6, 0, 0, 148),
  ('face-none', 'face', 'Ohne', 0, 'basic', 1, 0, 0, 149),
  ('face-shades', 'face', 'Sonnenbrille', 0, 'basic', 1, 0, 0, 150),
  ('face-round', 'face', 'Rundbrille', 120, 'common', 1, 0, 0, 151),
  ('face-heart', 'face', 'Herzbrille', 280, 'rare', 3, 0, 0, 152),
  ('face-aviator', 'face', 'Aviator', 300, 'rare', 5, 0, 0, 153),
  ('face-led', 'face', 'LED-Brille', 850, 'epic', 14, 0, 0, 154),
  ('ear-none', 'ear', 'Ohne', 0, 'basic', 1, 0, 0, 155),
  ('ear-stud', 'ear', 'Stecker', 0, 'basic', 1, 0, 0, 156),
  ('ear-hoops', 'ear', 'Creolen', 90, 'common', 1, 0, 0, 157),
  ('ear-cross', 'ear', 'Kreuz', 150, 'common', 1, 0, 0, 158),
  ('ear-multi', 'ear', 'Mehrfach-Piercing', 240, 'rare', 3, 0, 0, 159),
  ('ear-pearl', 'ear', 'Perle', 280, 'rare', 4, 0, 0, 160),
  ('ear-feather', 'ear', 'Feder', 350, 'rare', 6, 0, 0, 161),
  ('ear-diamond', 'ear', 'Diamant', 900, 'epic', 12, 0, 0, 162),
  ('ear-gold', 'ear', 'Goldcreolen XL', 1300, 'legendary', 18, 0, 0, 163),
  ('neck-none', 'neck', 'Ohne', 0, 'basic', 1, 0, 0, 164),
  ('neck-chain', 'neck', 'Kette', 0, 'basic', 1, 0, 0, 165),
  ('neck-scarf', 'neck', 'Schal', 140, 'common', 1, 0, 0, 166),
  ('neck-palm', 'neck', 'Palmen-Anhänger', 260, 'rare', 4, 0, 0, 167),
  ('neck-gold', 'neck', 'Dicke Goldkette', 1000, 'epic', 12, 0, 0, 168),
  ('neck-choker', 'neck', 'Choker', 90, 'common', 1, 0, 0, 169),
  ('neck-tags', 'neck', 'Dog Tags', 200, 'rare', 3, 0, 0, 170),
  ('scene-dusk', 'scene', 'Dämmerung', 0, 'basic', 1, 0, 0, 171),
  ('scene-peach', 'scene', 'Pfirsich', 0, 'basic', 1, 0, 0, 172),
  ('scene-violet', 'scene', 'Violett', 0, 'basic', 1, 0, 0, 173),
  ('scene-mint', 'scene', 'Mint', 0, 'basic', 1, 0, 0, 174),
  ('scene-gold', 'scene', 'Goldstunde', 0, 'basic', 1, 0, 0, 175),
  ('scene-night', 'scene', 'Nacht', 0, 'basic', 1, 0, 0, 176),
  ('scene-palms', 'scene', 'Palmen-Sunset', 350, 'rare', 3, 0, 0, 177),
  ('scene-skyline', 'scene', 'Skyline', 400, 'rare', 6, 0, 0, 178),
  ('scene-grid', 'scene', 'Neon-Grid', 900, 'epic', 10, 0, 0, 179),
  ('scene-duo', 'scene', 'Duo-Sunset', 0, 'epic', 1, 0, 5, 180),
  ('scene-legend', 'scene', 'Hall of Fame', 2000, 'legendary', 30, 0, 0, 181)
on conflict (id) do update set slot = excluded.slot, name = excluded.name, price = excluded.price, rarity = excluded.rarity,
  min_level = excluded.min_level, min_missions = excluded.min_missions, min_duo_level = excluded.min_duo_level, sort = excluded.sort;

create or replace function public.avatar_defaults() returns jsonb
language sql immutable set search_path = public as $$
  select '{"skin":"skin-3","faceShape":"shape-oval","build":"build-normal","eyes":"eyes-classic","eyeColor":"eye-brown","brows":"brow-natural","nose":"nose-straight","lips":"lips-natural","makeup":"mk-none","marks":"mark-none","hair":"hair-side","hairColor":"hc-black","beard":"beard-none","top":"top-jacket","tattoo":"tat-none","head":"head-none","face":"face-none","ear":"ear-none","neck":"neck-none","scene":"scene-dusk"}'::jsonb
$$;

alter table public.profiles disable trigger profiles_avatar_check;
update public.profiles set avatar = public.avatar_defaults() || avatar where not avatar ? 'faceShape';
alter table public.profiles enable trigger profiles_avatar_check;
alter table public.profiles alter column avatar set default
  '{"skin":"skin-3","faceShape":"shape-oval","build":"build-normal","eyes":"eyes-classic","eyeColor":"eye-brown","brows":"brow-natural","nose":"nose-straight","lips":"lips-natural","makeup":"mk-none","marks":"mark-none","hair":"hair-side","hairColor":"hc-black","beard":"beard-none","top":"top-jacket","tattoo":"tat-none","head":"head-none","face":"face-none","ear":"ear-none","neck":"neck-none","scene":"scene-dusk"}';

-- a profile may only wear what its owner owns or may wear for free; pieces already worn stay allowed
create or replace function public.check_avatar() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  e record;
  slots text[] := array['skin','faceShape','build','eyes','eyeColor','brows','nose','lips','makeup','marks','hair','hairColor','beard','top','tattoo','head','face','ear','neck','scene'];
begin
  new.avatar := public.avatar_from_legacy(new.avatar);
  -- clients from before the creator 2.0 send exactly the ten old slots
  if jsonb_typeof(new.avatar) = 'object' and not new.avatar ? 'faceShape'
     and new.avatar ?& array['skin','eyes','hair','hairColor','beard','top','head','face','neck','scene'] then
    new.avatar := public.avatar_defaults() || new.avatar;
  end if;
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

revoke execute on function public.avatar_defaults(), public.check_avatar() from public, anon, authenticated;

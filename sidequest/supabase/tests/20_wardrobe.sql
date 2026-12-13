-- Wardrobe & shop: purchases are atomic, unlocks are enforced, a profile only wears what it may wear.
\set ON_ERROR_STOP 1
set client_min_messages = notice;

insert into auth.users (id, email) values
  ('dddddddd-0000-0000-0000-000000000004', 'd@test'),
  ('eeeeeeee-0000-0000-0000-000000000005', 'e@test');
select set_config('t.d', 'dddddddd-0000-0000-0000-000000000004', false),
       set_config('t.e', 'eeeeeeee-0000-0000-0000-000000000005', false);
select t.ok((select avatar->>'top' from public.profiles where id = t.v('d')) = 'top-jacket', 'new players start with the default outfit');
select t.ok(public.avatar_from_legacy('{"skin":1,"hair":2,"hairColor":3,"outfit":1,"accessory":2,"bg":4}')->>'head' = 'head-cap', 'legacy avatars convert');

-- D gets some credits the honest way would take a while: set them as the system
update public.profiles set credits = 300 where id = t.v('d');

set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.d'), false);

-- free starters
update public.profiles set avatar = avatar || '{"hair":"hair-mohawk","scene":"scene-night"}' where id = t.v('d');
select t.ok((select avatar->>'hair' from public.profiles where id = t.v('d')) = 'hair-mohawk', 'free items can be worn');

-- wearing what you don't own
select t.fails($$update public.profiles set avatar = avatar || '{"top":"top-gold"}' where id = t.v('d')$$, 'gehört dir noch nicht');
select t.fails($$update public.profiles set avatar = avatar || '{"top":"hair-afro"}' where id = t.v('d')$$, 'Unbekanntes Item');
select t.fails($$update public.profiles set avatar = '{"skin":"skin-1"}' where id = t.v('d')$$, 'Ungültiger Charakter');
select t.fails($$update public.profiles set avatar = avatar || '{"cape":"x"}' where id = t.v('d')$$, 'Ungültiger Charakter');
-- creator 2.0: new slots, old ten-slot avatars are completed with defaults
select t.ok((select avatar->>'faceShape' from public.profiles where id = t.v('d')) = 'shape-oval', 'new players get the new slots');
update public.profiles set avatar = avatar || '{"nose":"nose-hook","eyeColor":"eye-green","tattoo":"tat-dots"}' where id = t.v('d');
select t.ok((select avatar->>'eyeColor' from public.profiles where id = t.v('d')) = 'eye-green', 'free new-slot items can be worn');
select t.fails($$update public.profiles set avatar = avatar || '{"tattoo":"tat-dragon"}' where id = t.v('d')$$, 'gehört dir noch nicht');
update public.profiles set avatar = avatar - array['faceShape','build','eyeColor','brows','nose','lips','makeup','marks','tattoo','ear'] where id = t.v('d');
select t.ok((select avatar->>'nose' from public.profiles where id = t.v('d')) = 'nose-straight', 'ten-slot avatars from old clients are completed');

-- cannot write ownership or credits directly
select t.fails($$insert into public.player_items (user_id, item_id, price_paid) values (t.v('d'), 'top-gold', 0)$$, 'permission denied');
select t.fails($$update public.profiles set credits = 99999 where id = t.v('d')$$, 'permission denied');

-- purchase
select t.ok((public.buy_item('hair-afro'))->>'credits' = '150', 'buy Afro for 150 → 150 left');
select t.ok((select credits from public.profiles where id = t.v('d')) = 165, 'balance debited once (+15 for the Neuer Look achievement)');
select t.ok((select amount from public.credit_transactions where user_id = t.v('d') and source_type = 'shop') = -150, 'purchase in the ledger');
select t.fails($$select public.buy_item('hair-afro')$$, 'Gehört dir schon');
update public.profiles set avatar = avatar || '{"hair":"hair-afro"}' where id = t.v('d');
select t.ok((select avatar->>'hair' from public.profiles where id = t.v('d')) = 'hair-afro', 'bought item can be worn');

-- locks and balance
select t.fails($$select public.buy_item('hair-flattop')$$, 'Noch gesperrt');            -- level 3
select t.fails($$select public.buy_item('top-bomber')$$, 'Nicht genug Credits');         -- 180 > 165
select t.fails($$select public.buy_item('top-crew')$$, 'kann man nicht kaufen');         -- reward item
select t.fails($$select public.buy_item('top-crew'' or 1=1')$$, 'nicht gefunden');
select t.fails($$update public.profiles set avatar = avatar || '{"top":"top-crew"}' where id = t.v('d')$$, 'gehört dir noch nicht');
select t.ok((select credits from public.profiles where id = t.v('d')) = 165, 'failed purchases cost nothing');

-- privacy: E cannot see D's wardrobe
select set_config('request.jwt.claim.sub', current_setting('t.e'), false);
select t.ok((select count(*) from public.player_items) = 0, 'wardrobes are private');

-- levels unlock items
reset role;
update public.profiles set xp_total = 9000 where id = t.v('d');   -- level 10
update public.profiles set credits = credits + 1000 where id = t.v('d');
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.d'), false);
select public.buy_item('hair-flattop');
select public.buy_item('hc-gold');
update public.profiles set avatar = avatar || '{"hair":"hair-flattop","hairColor":"hc-gold"}' where id = t.v('d');
select t.ok((select avatar->>'hairColor' from public.profiles where id = t.v('d')) = 'hc-gold', 'level-unlocked items bought and worn');
select t.ok((public.export_my_data())->'wardrobe' @> '[{"item_id":"hc-gold"}]', 'export contains the wardrobe');

-- reward item: MVP jersey after 25 missions, free
reset role;
update public.profiles set missions_completed = 25 where id = t.v('d');
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.d'), false);
update public.profiles set avatar = avatar || '{"top":"top-mvp"}' where id = t.v('d');
select t.ok((select avatar->>'top' from public.profiles where id = t.v('d')) = 'top-mvp', 'earned reward item can be worn without buying');
reset role;
\echo '✓ all wardrobe tests passed'

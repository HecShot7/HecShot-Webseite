-- 3D character fine-tuning: heritage blend + face/body sliders.
-- Cosmetic and free; validated strictly so nothing but small numbers can be stored.
-- Keys mirror src/game/look.ts (checked by look.test.ts).

create or replace function public.look_ok(l jsonb) returns boolean
language sql immutable set search_path = public as $$
  select jsonb_typeof(l) = 'object'
    and pg_column_size(l) < 2048
    and not exists (
      select 1 from jsonb_each(l) x
      where jsonb_typeof(x.value) <> 'number'
         or case
              when x.key in ('mum', 'dad') then (x.value)::numeric <> trunc((x.value)::numeric) or (x.value)::numeric not between 0 and 11
              when x.key = 'mix' then (x.value)::numeric not between 0 and 1
              when x.key in (
                'browHeight', 'browDepth', 'eyeSize', 'eyeTilt', 'eyeSpacing', 'noseWidth', 'noseLength', 'noseBridge',
                'cheekbones', 'cheeks', 'jawWidth', 'chin', 'chinLength', 'lipFull', 'mouthWidth', 'earSize',
                'height', 'shoulders', 'muscle', 'belly', 'legs', 'neck'
              ) then (x.value)::numeric not between -1 and 1
              else true
            end
    )
$$;

alter table public.profiles add column if not exists look jsonb not null default '{}'::jsonb;
alter table public.profiles drop constraint if exists profiles_look_ok;
alter table public.profiles add constraint profiles_look_ok check (public.look_ok(look));

grant update (look) on public.profiles to authenticated;

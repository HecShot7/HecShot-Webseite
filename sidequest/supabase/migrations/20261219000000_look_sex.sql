-- Body type for the realistic 3D character: 'sex' from -1 (feminine) to 1 (masculine).
-- Same strict validation as before, plus the new key (mirrors src/game/look.ts, checked by look.test.ts).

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
              when x.key = 'sex' then (x.value)::numeric not between -1 and 1
              when x.key in (
                'browHeight', 'browDepth', 'eyeSize', 'eyeTilt', 'eyeSpacing', 'noseWidth', 'noseLength', 'noseBridge',
                'cheekbones', 'cheeks', 'jawWidth', 'chin', 'chinLength', 'lipFull', 'mouthWidth', 'earSize',
                'height', 'shoulders', 'muscle', 'belly', 'legs', 'neck'
              ) then (x.value)::numeric not between -1 and 1
              else true
            end
    )
$$;

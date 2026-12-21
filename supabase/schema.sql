-- Nossas Finanças: banco de dados no Supabase.
-- Cole tudo no SQL Editor do Supabase e clique em "Run". Pode rodar de novo sem problema.

create table if not exists public.fc_docs (
  household  text not null,
  name       text not null check (name in ('casa', 'thais', 'romulo')),
  data       jsonb,
  updated_at timestamptz not null default now(),
  primary key (household, name)
);

-- Ninguém acessa a tabela diretamente; só pelas funções abaixo, que exigem o código da casa.
alter table public.fc_docs enable row level security;
revoke all on public.fc_docs from anon, authenticated;

-- Junta duas versões do documento da casa item a item (vence o item editado por último).
create or replace function public.fc_merge(a jsonb, b jsonb)
returns jsonb language sql immutable set search_path = public as $$
  select coalesce(jsonb_object_agg(coll, items), '{}'::jsonb) from (
    select coll, jsonb_agg(item) as items from (
      select distinct on (coll, item->>'id') coll, item from (
        select c.key as coll, e.value as item
          from jsonb_each(coalesce(a, '{}'::jsonb)) c,
               jsonb_array_elements(case when jsonb_typeof(c.value) = 'array' then c.value else '[]'::jsonb end) e
        union all
        select c.key, e.value
          from jsonb_each(coalesce(b, '{}'::jsonb)) c,
               jsonb_array_elements(case when jsonb_typeof(c.value) = 'array' then c.value else '[]'::jsonb end) e
      ) x
      order by coll, item->>'id', coalesce((item->>'updatedAt')::numeric, 0) desc
    ) y group by coll
  ) z;
$$;

create or replace function public.fc_get(p_household text)
returns table (name text, data jsonb, updated_at timestamptz)
language sql security definer set search_path = public as $$
  select d.name, d.data, d.updated_at from public.fc_docs d
  where length(p_household) >= 12 and d.household = p_household;
$$;

create or replace function public.fc_put(p_household text, p_name text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare result jsonb;
begin
  if length(p_household) < 12 then raise exception 'codigo da casa invalido'; end if;
  if p_name not in ('casa', 'thais', 'romulo') then raise exception 'documento invalido'; end if;
  if p_data is not null and pg_column_size(p_data) > 8000000 then raise exception 'documento grande demais'; end if;
  if p_data is null then
    delete from public.fc_docs where household = p_household and name = p_name;
    return null;
  end if;
  if p_name = 'casa' then
    insert into public.fc_docs as d (household, name, data) values (p_household, p_name, p_data)
    on conflict (household, name) do update set data = public.fc_merge(d.data, excluded.data), updated_at = now()
    returning d.data into result;
  else
    -- perfis pessoais chegam já criptografados com o PIN; o servidor não consegue lê-los
    insert into public.fc_docs as d (household, name, data) values (p_household, p_name, p_data)
    on conflict (household, name) do update set data = excluded.data, updated_at = now()
    returning d.data into result;
  end if;
  return result;
end;
$$;

revoke all on function public.fc_get(text) from public;
revoke all on function public.fc_put(text, text, jsonb) from public;
grant execute on function public.fc_get(text) to anon, authenticated;
grant execute on function public.fc_put(text, text, jsonb) to anon, authenticated;

-- Comprovantes (também em supabase/comprovantes.sql)

create table if not exists public.fc_files (
  household  text not null,
  id         text not null,
  owner      text not null check (owner in ('casa', 'thais', 'romulo')),
  data       jsonb not null,
  created_at timestamptz not null default now(),
  primary key (household, id)
);
alter table public.fc_files enable row level security;
revoke all on public.fc_files from anon, authenticated;

create or replace function public.fc_file_put(p_household text, p_id text, p_owner text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if length(p_household) < 12 then raise exception 'codigo da casa invalido'; end if;
  if p_owner not in ('casa', 'thais', 'romulo') then raise exception 'dono invalido'; end if;
  if p_id !~ '^rc_[A-Za-z0-9_-]{4,64}$' then raise exception 'id invalido'; end if;
  if pg_column_size(p_data) > 4000000 then raise exception 'arquivo grande demais'; end if;
  insert into public.fc_files (household, id, owner, data) values (p_household, p_id, p_owner, p_data)
  on conflict (household, id) do update set data = excluded.data, owner = excluded.owner;
end;
$$;

create or replace function public.fc_file_get(p_household text, p_id text)
returns jsonb language sql security definer set search_path = public as $$
  select f.data from public.fc_files f
  where length(p_household) >= 12 and f.household = p_household and f.id = p_id;
$$;

revoke all on function public.fc_file_put(text, text, text, jsonb) from public;
revoke all on function public.fc_file_get(text, text) from public;
grant execute on function public.fc_file_put(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.fc_file_get(text, text) to anon, authenticated;

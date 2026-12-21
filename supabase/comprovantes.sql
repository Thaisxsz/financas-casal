-- Nossas Finanças: comprovantes de pagamento (fotos e PDFs).
-- Cole no SQL Editor do Supabase e clique em "Run". Pode rodar de novo sem problema.
-- Ninguém acessa a tabela diretamente; só pelas funções, que exigem o código da casa.
-- Comprovantes dos perfis pessoais chegam criptografados; o servidor não consegue abrir.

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

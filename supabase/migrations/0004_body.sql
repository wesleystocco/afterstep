-- AFTERSTEP: medidas corporais. Pode ser executado mais de uma vez sem erro.
-- Executar no SQL Editor do Supabase ANTES de publicar a versao do app que usa medidas.
-- Varias medidas no mesmo dia sao permitidas. Campos opcionais podem ficar vazios.

create table if not exists public.body_measurements (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  measured_on date not null,
  weight_kg numeric(5,1) not null check (weight_kg between 20 and 400),
  source text not null default 'manual' check (source in ('manual', 'scale', 'bia')),
  body_fat_pct numeric(4,1) check (body_fat_pct between 2 and 75),
  waist_cm numeric(5,1) check (waist_cm between 30 and 250),
  arm_cm numeric(5,1) check (arm_cm between 10 and 100),
  thigh_cm numeric(5,1) check (thigh_cm between 20 and 150),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_seq bigint
);

drop trigger if exists a_lww on public.body_measurements;
create trigger a_lww before update on public.body_measurements
  for each row execute function public.sync_lww();

drop trigger if exists b_seq on public.body_measurements;
create trigger b_seq before insert or update on public.body_measurements
  for each row execute function public.sync_seq_stamp();

alter table public.body_measurements enable row level security;

drop policy if exists own_rows on public.body_measurements;
create policy own_rows on public.body_measurements for all to authenticated
  using (user_id = auth.uid() and public.is_active())
  with check (user_id = auth.uid() and public.is_active());

grant select, insert, update on public.body_measurements to authenticated;
notify pgrst, 'reload schema';

-- conferencia: deve listar body_measurements com authenticated e postgres
select table_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as permissoes
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'body_measurements'
group by 1, 2 order by 1, 2;

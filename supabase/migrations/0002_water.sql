-- AFTERSTEP: agua. Pode ser executado mais de uma vez sem erro.
-- Executar no SQL Editor do Supabase ANTES de publicar a versao do app que usa agua.

create table if not exists public.water_logs (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ml smallint not null check (ml between 1 and 3000),
  logged_at timestamptz not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_seq bigint
);

drop trigger if exists a_lww on public.water_logs;
create trigger a_lww before update on public.water_logs
  for each row execute function public.sync_lww();

drop trigger if exists b_seq on public.water_logs;
create trigger b_seq before insert or update on public.water_logs
  for each row execute function public.sync_seq_stamp();

alter table public.water_logs enable row level security;

drop policy if exists own_rows on public.water_logs;
create policy own_rows on public.water_logs for all to authenticated
  using (user_id = auth.uid() and public.is_active())
  with check (user_id = auth.uid() and public.is_active());

-- meta diaria de agua (ml), editavel pela propria pessoa
alter table public.profiles
  add column if not exists water_goal_ml int not null default 2500
  check (water_goal_ml between 500 and 10000);

grant update (water_goal_ml) on public.profiles to authenticated;

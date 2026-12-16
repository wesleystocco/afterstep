-- AFTERSTEP: medidas corporais. Pode ser executado mais de uma vez sem erro.

create table if not exists public.body_measurements (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  measured_on date not null,
  weight_kg numeric(5,1) not null check (weight_kg between 20 and 500),
  source text not null check (source in ('Manual', 'BIA')),
  body_fat_pct numeric(5,1) check (body_fat_pct between 0 and 70),
  waist_cm numeric(5,1) check (waist_cm between 0 and 300),
  arm_cm numeric(5,1) check (arm_cm between 0 and 300),
  thigh_cm numeric(5,1) check (thigh_cm between 0 and 300),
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

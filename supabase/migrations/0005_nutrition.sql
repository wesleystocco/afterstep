-- AFTERSTEP: nutrição. Pode ser executado mais de uma vez sem erro.
-- Executar no SQL Editor do Supabase ANTES de 0006_foods_taco.sql e antes de publicar a versão do app com Nutrição.

-- Base de alimentos: global, só leitura para quem usa (como exercises). Valores por 100 g.
create table if not exists public.foods (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  kcal numeric(6,1) not null check (kcal between 0 and 1000),
  protein_g numeric(5,1) not null check (protein_g between 0 and 100),
  carbs_g numeric(5,1) not null check (carbs_g between 0 and 100),
  fat_g numeric(5,1) not null check (fat_g between 0 and 100),
  source text not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_seq bigint
);

drop trigger if exists b_seq on public.foods;
create trigger b_seq before insert or update on public.foods
  for each row execute function public.sync_seq_stamp();

alter table public.foods enable row level security;
drop policy if exists foods_read on public.foods;
create policy foods_read on public.foods for select to authenticated using (true);
drop policy if exists foods_admin_write on public.foods;
create policy foods_admin_write on public.foods for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select on public.foods to authenticated;

-- Refeições: cada registro guarda uma CÓPIA dos valores, então mudar a base nunca altera o histórico.
create table if not exists public.meal_entries (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  meal text not null check (meal in ('cafe', 'almoco', 'lanche', 'jantar')),
  name text not null check (char_length(name) between 1 and 120),
  grams numeric(6,1) not null check (grams > 0 and grams <= 5000),
  kcal numeric(7,1) not null check (kcal between 0 and 50000),
  protein_g numeric(6,1) not null check (protein_g between 0 and 5000),
  carbs_g numeric(6,1) not null check (carbs_g between 0 and 5000),
  fat_g numeric(6,1) not null check (fat_g between 0 and 5000),
  food_id uuid references public.foods(id) on delete set null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_seq bigint
);

drop trigger if exists a_lww on public.meal_entries;
create trigger a_lww before update on public.meal_entries
  for each row execute function public.sync_lww();

drop trigger if exists b_seq on public.meal_entries;
create trigger b_seq before insert or update on public.meal_entries
  for each row execute function public.sync_seq_stamp();

alter table public.meal_entries enable row level security;

drop policy if exists own_rows on public.meal_entries;
create policy own_rows on public.meal_entries for all to authenticated
  using (user_id = auth.uid() and public.is_active())
  with check (user_id = auth.uid() and public.is_active());

grant select, insert, update on public.meal_entries to authenticated;

-- Metas digitadas pela própria pessoa (o app não prescreve). Vazias até ela preencher.
alter table public.profiles
  add column if not exists kcal_goal int check (kcal_goal between 500 and 10000),
  add column if not exists protein_goal_g int check (protein_goal_g between 0 and 1000),
  add column if not exists carbs_goal_g int check (carbs_goal_g between 0 and 1000),
  add column if not exists fat_goal_g int check (fat_goal_g between 0 and 1000);

grant update (kcal_goal, protein_goal_g, carbs_goal_g, fat_goal_g) on public.profiles to authenticated;

notify pgrst, 'reload schema';

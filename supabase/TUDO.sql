-- AFTERSTEP: o banco inteiro num arquivo só (0001_init.sql até 0014_about_you.sql).
-- Supabase → SQL Editor → New query → cole tudo → Run.
-- Serve num banco vazio e no banco que você já tem: pode rodar de novo sem estragar nada.
-- A 0001 só roda se o banco ainda não tem a tabela profiles; as outras usam "if not exists",
-- "or replace" e "on conflict". No fim, a CONFERÊNCIA lista cada tabela, RLS e função.
-- Gerado por scripts/full-sql.mjs; não edite à mão, edite os arquivos em supabase/migrations.
--
-- Depois de rodar, para tornar sua conta administradora (troque pelo seu e-mail, já cadastrado no app):
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'SEU_EMAIL_AQUI');

-- ===================== 0001_init.sql =====================
do $afterstep_guard$
begin
  if to_regclass('public.profiles') is null then
    execute $afterstep_0001$
-- AFTERSTEP etapa 1: esquema, RLS, convites e funcoes de administrador.
-- Executar uma vez no SQL Editor do Supabase. Nao contem convites nem administradores.

create sequence if not exists public.sync_seq;

-- ---------- tabelas ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  disabled boolean not null default false,
  display_name text,
  goal text check (goal in ('hipertrofia', 'forca', 'condicionamento', 'saude')),
  days_per_week smallint not null default 3 check (days_per_week between 1 and 7),
  consent jsonb,
  invite_code text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz,
  last_sync_at timestamptz
);

create table public.invites (
  code text primary key,
  max_uses int not null check (max_uses between 1 and 1000),
  uses int not null default 0,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  muscle_group text not null,
  equipment text,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_seq bigint
);

create table public.routines (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  day_of_week smallint check (day_of_week between 0 and 6),
  origin text not null default 'manual' check (origin in ('regras', 'manual')),
  position int not null default 0,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_seq bigint
);

create table public.routine_exercises (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  routine_id uuid not null references public.routines(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id),
  position int not null default 0,
  sets smallint not null check (sets between 1 and 20),
  reps_min smallint not null,
  reps_max smallint not null,
  rest_seconds smallint not null default 90,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_seq bigint
);

create table public.workout_sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  routine_id uuid references public.routines(id) on delete set null,
  routine_name text not null,
  status text not null check (status in ('active', 'finished', 'discarded')),
  started_at timestamptz not null,
  ended_at timestamptz,
  rating smallint check (rating between 1 and 5),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_seq bigint
);

create table public.set_logs (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id uuid not null references public.workout_sessions(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id),
  set_index smallint not null,
  load_kg numeric(6, 2) not null check (load_kg >= 0),
  reps smallint not null check (reps >= 1),
  rir smallint check (rir between 0 and 4),
  done_at timestamptz not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_seq bigint
);

-- ---------- funcoes de apoio ----------
create function public.is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select coalesce((select role = 'admin' and not disabled from public.profiles where id = auth.uid()), false);
$$;

create function public.is_active() returns boolean
language sql security definer stable set search_path = public as $$
  select coalesce((select not disabled from public.profiles where id = auth.uid()), false);
$$;

create function public.sync_lww() returns trigger language plpgsql as $$
begin
  if new.updated_at < old.updated_at then
    return old;
  end if;
  return new;
end $$;

create function public.sync_seq_stamp() returns trigger language plpgsql as $$
begin
  new.server_seq := nextval('public.sync_seq');
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['exercises', 'routines', 'routine_exercises', 'workout_sessions', 'set_logs'] loop
    execute format('create trigger a_lww before update on public.%I for each row execute function public.sync_lww()', t);
    execute format('create trigger b_seq before insert or update on public.%I for each row execute function public.sync_seq_stamp()', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
  foreach t in array array['routines', 'routine_exercises', 'workout_sessions', 'set_logs'] loop
    execute format(
      'create policy own_rows on public.%I for all to authenticated using (user_id = auth.uid() and public.is_active()) with check (user_id = auth.uid() and public.is_active())', t);
  end loop;
end $$;

-- ---------- RLS: perfis, convites, exercicios ----------
alter table public.profiles enable row level security;
alter table public.invites enable row level security;

create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

revoke update on public.profiles from authenticated;
grant update (display_name, goal, days_per_week, consent, last_seen_at, last_sync_at) on public.profiles to authenticated;
revoke insert, delete on public.profiles from authenticated, anon;
revoke all on public.invites from authenticated, anon;

create policy exercises_read on public.exercises for select to authenticated using (true);
create policy exercises_admin_insert on public.exercises for insert to authenticated with check (public.is_admin());
create policy exercises_admin_update on public.exercises for update to authenticated using (public.is_admin()) with check (public.is_admin());

revoke all on all tables in schema public from anon;

-- ---------- convites e novos usuarios ----------
create function public.enforce_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_code text := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
begin
  update public.invites set uses = uses + 1
   where code = v_code and not revoked and uses < max_uses;
  if not found then
    raise exception 'invite_invalid';
  end if;
  return new;
end $$;

create trigger enforce_invite before insert on auth.users
  for each row execute function public.enforce_invite();

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, invite_code)
  values (new.id, upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', ''))));
  return new;
end $$;

create trigger handle_new_user after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.check_invite(p_code text) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.invites
     where code = upper(trim(p_code)) and not revoked and uses < max_uses
  );
$$;

-- ---------- conta propria ----------
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- administrador ----------
create function public.admin_list_users() returns table (
  id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz,
  last_sync_at timestamptz, disabled boolean, role text, sessions_count bigint, invite_code text
) language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query
    select u.id, u.email::text, u.created_at, u.last_sign_in_at, p.last_sync_at, p.disabled, p.role,
           (select count(*) from public.workout_sessions s
             where s.user_id = u.id and s.deleted_at is null and s.status = 'finished'),
           p.invite_code
      from auth.users u join public.profiles p on p.id = u.id
     order by u.created_at desc;
end $$;

create function public.admin_set_disabled(p_user uuid, p_disabled boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_user = auth.uid() then raise exception 'cannot_disable_self'; end if;
  update public.profiles set disabled = p_disabled where id = p_user;
  update auth.users set banned_until = case when p_disabled then now() + interval '100 years' else null end
   where id = p_user;
end $$;

create function public.admin_delete_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_user = auth.uid() then raise exception 'cannot_delete_self'; end if;
  delete from auth.users where id = p_user;
end $$;

create function public.admin_create_invite(p_max_uses int) returns text
language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
  insert into public.invites (code, max_uses) values (v_code, p_max_uses);
  return v_code;
end $$;

create function public.admin_revoke_invite(p_code text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.invites set revoked = true where code = upper(trim(p_code));
end $$;

create function public.admin_list_invites() returns table (
  code text, max_uses int, uses int, revoked boolean, created_at timestamptz
) language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query select i.code, i.max_uses, i.uses, i.revoked, i.created_at
                 from public.invites i order by i.created_at desc;
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.check_invite(text) to anon, authenticated;
grant execute on function public.is_admin(), public.is_active(), public.delete_my_account(),
  public.admin_list_users(), public.admin_set_disabled(uuid, boolean), public.admin_delete_user(uuid),
  public.admin_create_invite(int), public.admin_revoke_invite(text), public.admin_list_invites()
  to authenticated;

-- ---------- biblioteca inicial de exercicios ----------
insert into public.exercises (slug, name, muscle_group, equipment) values
  ('supino-reto', 'Supino reto', 'Peito', 'Barra'),
  ('supino-inclinado', 'Supino inclinado', 'Peito', 'Halteres'),
  ('supino-maquina', 'Supino na máquina', 'Peito', 'Máquina'),
  ('crucifixo', 'Crucifixo', 'Peito', 'Halteres'),
  ('crossover', 'Crossover', 'Peito', 'Cabo'),
  ('flexao', 'Flexão', 'Peito', 'Peso do corpo'),
  ('remada-curvada', 'Remada curvada', 'Costas', 'Barra'),
  ('puxada-frontal', 'Puxada frontal', 'Costas', 'Máquina'),
  ('remada-baixa', 'Remada baixa', 'Costas', 'Cabo'),
  ('remada-unilateral', 'Remada unilateral', 'Costas', 'Halter'),
  ('barra-fixa', 'Barra fixa', 'Costas', 'Peso do corpo'),
  ('desenvolvimento', 'Desenvolvimento', 'Ombros', 'Halteres'),
  ('elevacao-lateral', 'Elevação lateral', 'Ombros', 'Halteres'),
  ('elevacao-frontal', 'Elevação frontal', 'Ombros', 'Halteres'),
  ('face-pull', 'Face pull', 'Ombros', 'Cabo'),
  ('rosca-direta', 'Rosca direta', 'Bíceps', 'Barra'),
  ('rosca-martelo', 'Rosca martelo', 'Bíceps', 'Halteres'),
  ('triceps-corda', 'Tríceps corda', 'Tríceps', 'Cabo'),
  ('triceps-testa', 'Tríceps testa', 'Tríceps', 'Barra'),
  ('mergulho-banco', 'Mergulho no banco', 'Tríceps', 'Peso do corpo'),
  ('agachamento-livre', 'Agachamento livre', 'Pernas', 'Barra'),
  ('agachamento-bulgaro', 'Agachamento búlgaro', 'Pernas', 'Halteres'),
  ('leg-press', 'Leg press', 'Pernas', 'Máquina'),
  ('stiff', 'Stiff', 'Posterior', 'Barra'),
  ('cadeira-extensora', 'Cadeira extensora', 'Pernas', 'Máquina'),
  ('mesa-flexora', 'Mesa flexora', 'Posterior', 'Máquina'),
  ('cadeira-abdutora', 'Cadeira abdutora', 'Glúteos', 'Máquina'),
  ('afundo', 'Afundo', 'Pernas', 'Halteres'),
  ('elevacao-pelvica', 'Elevação pélvica', 'Glúteos', 'Barra'),
  ('panturrilha-em-pe', 'Panturrilha em pé', 'Panturrilha', 'Máquina'),
  ('panturrilha-sentado', 'Panturrilha sentado', 'Panturrilha', 'Máquina'),
  ('abdominal', 'Abdominal', 'Core', 'Peso do corpo'),
  ('prancha', 'Prancha', 'Core', 'Peso do corpo');
$afterstep_0001$;
  end if;
end
$afterstep_guard$;

-- ===================== 0002_water.sql =====================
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

-- ===================== 0003_checkin.sql =====================
-- AFTERSTEP: check-in diario. Pode ser executado mais de uma vez sem erro.
-- Executar no SQL Editor do Supabase ANTES de publicar a versao do app que usa check-in.
-- Respostas vazias (null) sao permitidas: toda pergunta pode ser pulada.

create table if not exists public.check_ins (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  sleep smallint check (sleep between 1 and 4),
  energy smallint check (energy between 1 and 3),
  soreness smallint check (soreness between 0 and 2),
  mood smallint check (mood between 1 and 3),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_seq bigint,
  unique (user_id, day)
);

drop trigger if exists a_lww on public.check_ins;
create trigger a_lww before update on public.check_ins
  for each row execute function public.sync_lww();

drop trigger if exists b_seq on public.check_ins;
create trigger b_seq before insert or update on public.check_ins
  for each row execute function public.sync_seq_stamp();

alter table public.check_ins enable row level security;

drop policy if exists own_rows on public.check_ins;
create policy own_rows on public.check_ins for all to authenticated
  using (user_id = auth.uid() and public.is_active())
  with check (user_id = auth.uid() and public.is_active());

-- acesso explicito pela API so para quem esta logado (a RLS acima limita as proprias linhas)
grant select, insert, update on public.check_ins to authenticated;
notify pgrst, 'reload schema';

-- ===================== 0004_body_measurements.sql =====================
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

-- ===================== 0005_nutrition.sql =====================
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

-- ===================== 0006_foods_taco.sql =====================
-- AFTERSTEP: base de alimentos (143 itens) da TACO 4ª edição, NEPA/UNICAMP, 2011. Valores por 100 g.
-- Gerado por scripts/import-taco.mjs a partir do PDF oficial. Não editar à mão.
-- Executar no SQL Editor do Supabase DEPOIS de 0005_nutrition.sql. Pode ser executado mais de uma vez.

insert into public.foods (slug, name, kcal, protein_g, carbs_g, fat_g, source) values
  ('arroz-branco-cozido', 'Arroz branco, cozido', 128, 2.5, 28.1, 0.2, 'TACO 4ª ed.: Arroz, tipo 1, cozido'),
  ('arroz-integral-cozido', 'Arroz integral, cozido', 124, 2.6, 25.8, 1, 'TACO 4ª ed.: Arroz, integral, cozido'),
  ('aveia-flocos', 'Aveia em flocos', 394, 13.9, 66.6, 8.5, 'TACO 4ª ed.: Aveia, flocos, crua'),
  ('pao-frances', 'Pão francês', 300, 8, 58.6, 3.1, 'TACO 4ª ed.: Pão, trigo, francês'),
  ('pao-forma-integral', 'Pão de forma integral', 253, 9.4, 49.9, 3.7, 'TACO 4ª ed.: Pão, trigo, forma, integral'),
  ('torrada', 'Torrada de pão francês', 377, 10.5, 74.6, 3.3, 'TACO 4ª ed.: Torrada, pão francês'),
  ('pao-de-queijo', 'Pão de queijo, assado', 363, 5.1, 34.2, 24.6, 'TACO 4ª ed.: Pão, de queijo, assado'),
  ('biscoito-cream-cracker', 'Biscoito cream cracker', 432, 10.1, 68.7, 14.4, 'TACO 4ª ed.: Biscoito, salgado, cream cracker'),
  ('biscoito-maisena', 'Biscoito maisena', 443, 8.1, 75.2, 12, 'TACO 4ª ed.: Biscoito, doce, maisena'),
  ('cuscuz-milho', 'Cuscuz de milho, cozido', 113, 2.2, 25.3, 0.7, 'TACO 4ª ed.: Cuscuz, de milho, cozido com sal'),
  ('pipoca', 'Pipoca com óleo, sem sal', 448, 9.9, 70.3, 15.9, 'TACO 4ª ed.: Pipoca, com óleo de soja, sem sal'),
  ('macarrao-cru', 'Macarrão de trigo, cru', 371, 10, 77.9, 1.3, 'TACO 4ª ed.: Macarrão, trigo, cru'),
  ('macarrao-instantaneo', 'Macarrão instantâneo', 436, 8.8, 62.4, 17.2, 'TACO 4ª ed.: Macarrão, instantâneo'),
  ('fuba', 'Fubá de milho', 353, 7.2, 78.9, 1.9, 'TACO 4ª ed.: Milho, fubá, cru'),
  ('polenta', 'Polenta pré-cozida', 103, 2.3, 23.3, 0.3, 'TACO 4ª ed.: Polenta, pré-cozida'),
  ('farinha-mandioca-torrada', 'Farinha de mandioca, torrada', 365, 1.2, 89.2, 0.3, 'TACO 4ª ed.: Farinha, de mandioca, torrada'),
  ('farofa', 'Farofa de mandioca, temperada', 406, 2.1, 80.3, 9.1, 'TACO 4ª ed.: Mandioca, farofa, temperada'),
  ('farinha-trigo', 'Farinha de trigo', 360, 9.8, 75.1, 1.4, 'TACO 4ª ed.: Farinha, de trigo'),
  ('cereal-matinal-milho', 'Cereal matinal de milho', 365, 7.2, 83.8, 1, 'TACO 4ª ed.: Cereal matinal, milho'),
  ('bolo-chocolate', 'Bolo de chocolate', 410, 6.2, 54.7, 18.5, 'TACO 4ª ed.: Bolo, pronto, chocolate'),
  ('batata-doce-cozida', 'Batata-doce, cozida', 77, 0.6, 18.4, 0.1, 'TACO 4ª ed.: Batata, doce, cozida'),
  ('batata-cozida', 'Batata inglesa, cozida', 52, 1.2, 11.9, 0, 'TACO 4ª ed.: Batata, inglesa, cozida'),
  ('batata-frita', 'Batata frita', 267, 5, 35.6, 13.1, 'TACO 4ª ed.: Batata, inglesa, frita'),
  ('mandioca-cozida', 'Mandioca, cozida', 125, 0.6, 30.1, 0.3, 'TACO 4ª ed.: Mandioca, cozida'),
  ('nhoque', 'Nhoque de batata, cozido', 181, 5.9, 36.8, 1.9, 'TACO 4ª ed.: Nhoque, batata, cozido'),
  ('abobora-cabotia-cozida', 'Abóbora cabotiá, cozida', 48, 1.4, 10.8, 0.7, 'TACO 4ª ed.: Abóbora, cabotian, cozida'),
  ('abobrinha-cozida', 'Abobrinha, cozida', 15, 1.1, 3, 0.2, 'TACO 4ª ed.: Abobrinha, italiana, cozida'),
  ('alface-americana', 'Alface americana', 9, 0.6, 1.7, 0.1, 'TACO 4ª ed.: Alface, americana, crua'),
  ('alface-crespa', 'Alface crespa', 11, 1.3, 1.7, 0.2, 'TACO 4ª ed.: Alface, crespa, crua'),
  ('beterraba-cozida', 'Beterraba, cozida', 32, 1.3, 7.2, 0.1, 'TACO 4ª ed.: Beterraba, cozida'),
  ('brocolis-cozido', 'Brócolis, cozido', 25, 2.1, 4.4, 0.5, 'TACO 4ª ed.: Brócolis, cozido'),
  ('cenoura-cozida', 'Cenoura, cozida', 30, 0.8, 6.7, 0.2, 'TACO 4ª ed.: Cenoura, cozida'),
  ('cenoura-crua', 'Cenoura, crua', 34, 1.3, 7.7, 0.2, 'TACO 4ª ed.: Cenoura, crua'),
  ('chuchu-cozido', 'Chuchu, cozido', 19, 0.4, 4.8, 0, 'TACO 4ª ed.: Chuchu, cozido'),
  ('couve-refogada', 'Couve, refogada', 90, 1.7, 8.7, 6.6, 'TACO 4ª ed.: Couve, manteiga, refogada'),
  ('couve-flor-cozida', 'Couve-flor, cozida', 19, 1.2, 3.9, 0.3, 'TACO 4ª ed.: Couve-flor, cozida'),
  ('cebola-crua', 'Cebola, crua', 39, 1.7, 8.9, 0.1, 'TACO 4ª ed.: Cebola, crua'),
  ('pepino', 'Pepino', 10, 0.9, 2, 0, 'TACO 4ª ed.: Pepino, cru'),
  ('pimentao-verde', 'Pimentão verde', 21, 1.1, 4.9, 0.2, 'TACO 4ª ed.: Pimentão, verde, cru'),
  ('repolho', 'Repolho', 17, 0.9, 3.9, 0.1, 'TACO 4ª ed.: Repolho, branco, cru'),
  ('rucula', 'Rúcula', 13, 1.8, 2.2, 0.1, 'TACO 4ª ed.: Rúcula, crua'),
  ('tomate', 'Tomate', 15, 1.1, 3.1, 0.2, 'TACO 4ª ed.: Tomate, com semente, cru'),
  ('vagem', 'Vagem, crua', 25, 1.8, 5.3, 0.2, 'TACO 4ª ed.: Vagem, crua'),
  ('abacate', 'Abacate', 96, 1.2, 6, 8.4, 'TACO 4ª ed.: Abacate, cru'),
  ('abacaxi', 'Abacaxi', 48, 0.9, 12.3, 0.1, 'TACO 4ª ed.: Abacaxi, cru'),
  ('acai-polpa', 'Açaí, polpa', 58, 0.8, 6.2, 3.9, 'TACO 4ª ed.: Açaí, polpa, congelada'),
  ('acerola', 'Acerola', 33, 0.9, 8, 0.2, 'TACO 4ª ed.: Acerola, crua'),
  ('banana-prata', 'Banana-prata', 98, 1.3, 26, 0.1, 'TACO 4ª ed.: Banana, prata, crua'),
  ('banana-nanica', 'Banana-nanica', 92, 1.4, 23.8, 0.1, 'TACO 4ª ed.: Banana, nanica, crua'),
  ('goiaba', 'Goiaba vermelha', 54, 1.1, 13, 0.4, 'TACO 4ª ed.: Goiaba, vermelha, com casca, crua'),
  ('kiwi', 'Kiwi', 51, 1.3, 11.5, 0.6, 'TACO 4ª ed.: Kiwi, cru'),
  ('laranja-pera', 'Laranja-pera', 37, 1, 8.9, 0.1, 'TACO 4ª ed.: Laranja, pêra, crua'),
  ('suco-laranja', 'Suco de laranja-pera', 33, 0.7, 7.6, 0.1, 'TACO 4ª ed.: Laranja, pêra, suco'),
  ('maca', 'Maçã com casca', 63, 0.2, 16.6, 0.2, 'TACO 4ª ed.: Maçã, Argentina, com casca, crua'),
  ('mamao-formosa', 'Mamão formosa', 45, 0.8, 11.6, 0.1, 'TACO 4ª ed.: Mamão, Formosa, cru'),
  ('mamao-papaia', 'Mamão papaia', 40, 0.5, 10.4, 0.1, 'TACO 4ª ed.: Mamão, Papaia, cru'),
  ('manga', 'Manga Tommy', 51, 0.9, 12.8, 0.2, 'TACO 4ª ed.: Manga, Tommy Atkins, crua'),
  ('maracuja', 'Maracujá', 68, 2, 12.3, 2.1, 'TACO 4ª ed.: Maracujá, cru'),
  ('melancia', 'Melancia', 33, 0.9, 8.1, 0, 'TACO 4ª ed.: Melancia, crua'),
  ('melao', 'Melão', 29, 0.7, 7.5, 0, 'TACO 4ª ed.: Melão, cru'),
  ('mexerica', 'Mexerica', 37, 0.7, 9.3, 0.1, 'TACO 4ª ed.: Mexerica, Rio, crua'),
  ('morango', 'Morango', 30, 0.9, 6.8, 0.3, 'TACO 4ª ed.: Morango, cru'),
  ('pera', 'Pera', 61, 0.2, 16.1, 0.2, 'TACO 4ª ed.: Pêra, Park, crua'),
  ('uva', 'Uva Itália', 53, 0.7, 13.6, 0.2, 'TACO 4ª ed.: Uva, Itália, crua'),
  ('azeite-oliva', 'Azeite de oliva extra virgem', 884, 0, 0, 100, 'TACO 4ª ed.: Azeite, de oliva, extra virgem'),
  ('oleo-soja', 'Óleo de soja', 884, 0, 0, 100, 'TACO 4ª ed.: Óleo, de soja'),
  ('manteiga', 'Manteiga com sal', 726, 0.4, 0.1, 82.4, 'TACO 4ª ed.: Manteiga, com sal'),
  ('margarina', 'Margarina com sal', 596, 0, 0, 67.4, 'TACO 4ª ed.: Margarina, com óleo hidrogenado, com sal (65% de lipídeos)'),
  ('atum-oleo', 'Atum em conserva no óleo', 166, 26.2, 0, 6, 'TACO 4ª ed.: Atum, conserva em óleo'),
  ('salmao-grelhado', 'Salmão grelhado', 243, 26.1, 0, 14.5, 'TACO 4ª ed.: Salmão, sem pele, fresco, grelhado'),
  ('peixe-branco-grelhado', 'Abadejo, filé grelhado', 130, 27.6, 0, 1.3, 'TACO 4ª ed.: Abadejo, filé, congelado, grelhado'),
  ('merluza-assada', 'Merluza, filé assado', 122, 26.6, 0, 0.9, 'TACO 4ª ed.: Merluza, filé, assado'),
  ('camarao-cru', 'Camarão, cru', 47, 10, 0, 0.5, 'TACO 4ª ed.: Camarão, Rio Grande, grande, cru'),
  ('carne-moida', 'Carne moída (acém), cozida', 212, 26.7, 0, 10.9, 'TACO 4ª ed.: Carne, bovina, acém, moído, cozido'),
  ('contra-file-grelhado', 'Contrafilé sem gordura, grelhado', 194, 35.9, 0, 4.5, 'TACO 4ª ed.: Carne, bovina, contra-filé, sem gordura, grelhado'),
  ('file-mignon-grelhado', 'Filé-mignon, grelhado', 220, 32.8, 0, 8.8, 'TACO 4ª ed.: Carne, bovina, filé mingnon, sem gordura, grelhado'),
  ('patinho-grelhado', 'Patinho, grelhado', 219, 35.9, 0, 7.3, 'TACO 4ª ed.: Carne, bovina, patinho, sem gordura, grelhado'),
  ('picanha-grelhada', 'Picanha com gordura, grelhada', 289, 26.4, 0, 19.5, 'TACO 4ª ed.: Carne, bovina, picanha, com gordura, grelhada'),
  ('lagarto-cozido', 'Lagarto, cozido', 222, 32.9, 0, 9.1, 'TACO 4ª ed.: Carne, bovina, lagarto, cozido'),
  ('coxao-mole-cozido', 'Coxão mole, cozido', 219, 32.4, 0, 8.9, 'TACO 4ª ed.: Carne, bovina, coxão mole, sem gordura, cozido'),
  ('costela-assada', 'Costela bovina, assada', 373, 28.8, 0, 27.7, 'TACO 4ª ed.: Carne, bovina, costela, assada'),
  ('frango-peito-grelhado', 'Peito de frango grelhado', 159, 32, 0, 2.5, 'TACO 4ª ed.: Frango, peito, sem pele, grelhado'),
  ('frango-peito-cru', 'Peito de frango cru', 119, 21.5, 0, 3, 'TACO 4ª ed.: Frango, peito, sem pele, cru'),
  ('frango-peito-cozido', 'Peito de frango cozido', 163, 31.5, 0, 3.2, 'TACO 4ª ed.: Frango, peito, sem pele, cozido'),
  ('frango-coxa-cozida', 'Coxa de frango sem pele, cozida', 167, 26.9, 0, 5.8, 'TACO 4ª ed.: Frango, coxa, sem pele, cozida'),
  ('frango-sobrecoxa-assada', 'Sobrecoxa sem pele, assada', 233, 29.2, 0, 12, 'TACO 4ª ed.: Frango, sobrecoxa, sem pele, assada'),
  ('frango-milanesa', 'Filé de frango à milanesa', 221, 28.5, 7.5, 7.8, 'TACO 4ª ed.: Frango, filé, à milanesa'),
  ('coxinha', 'Coxinha de frango', 283, 9.6, 34.5, 11.8, 'TACO 4ª ed.: Coxinha de frango, frita'),
  ('hamburguer-grelhado', 'Hambúrguer bovino, grelhado', 210, 13.2, 11.3, 12.4, 'TACO 4ª ed.: Hambúrguer, bovino, grelhado'),
  ('linguica-frango', 'Linguiça de frango, grelhada', 244, 18.2, 0, 18.4, 'TACO 4ª ed.: Lingüiça, frango, grelhada'),
  ('linguica-porco', 'Linguiça de porco, grelhada', 296, 23.2, 0, 21.9, 'TACO 4ª ed.: Lingüiça, porco, grelhada'),
  ('lombo-porco-assado', 'Lombo de porco, assado', 210, 35.7, 0, 6.4, 'TACO 4ª ed.: Porco, lombo, assado'),
  ('bisteca-grelhada', 'Bisteca de porco, grelhada', 280, 28.9, 0, 17.4, 'TACO 4ª ed.: Porco, bisteca, grelhada'),
  ('presunto', 'Presunto sem capa de gordura', 94, 14.3, 2.1, 2.7, 'TACO 4ª ed.: Presunto, sem capa de gordura'),
  ('mortadela', 'Mortadela', 269, 12, 5.8, 21.6, 'TACO 4ª ed.: Mortadela'),
  ('peru-assado', 'Peru, assado', 163, 26.2, 0, 5.7, 'TACO 4ª ed.: Peru, congelado, assado'),
  ('iogurte-natural', 'Iogurte natural', 51, 4.1, 1.9, 3, 'TACO 4ª ed.: Iogurte, natural'),
  ('iogurte-desnatado', 'Iogurte natural desnatado', 41, 3.8, 5.8, 0.3, 'TACO 4ª ed.: Iogurte, natural, desnatado'),
  ('iogurte-morango', 'Iogurte sabor morango', 70, 2.7, 9.7, 2.3, 'TACO 4ª ed.: Iogurte, sabor morango'),
  ('leite-achocolatado', 'Leite achocolatado', 83, 2.1, 14.2, 2.2, 'TACO 4ª ed.: Leite, de vaca, achocolatado'),
  ('leite-integral-po', 'Leite integral em pó', 497, 25.4, 39.2, 26.9, 'TACO 4ª ed.: Leite, de vaca, integral, pó'),
  ('queijo-minas-frescal', 'Queijo minas frescal', 264, 17.4, 3.2, 20.2, 'TACO 4ª ed.: Queijo, minas, frescal'),
  ('mucarela', 'Queijo muçarela', 330, 22.6, 3, 25.2, 'TACO 4ª ed.: Queijo, mozarela'),
  ('parmesao', 'Queijo parmesão', 453, 35.6, 1.7, 33.5, 'TACO 4ª ed.: Queijo, parmesão'),
  ('queijo-prato', 'Queijo prato', 360, 22.7, 1.9, 29.1, 'TACO 4ª ed.: Queijo, prato'),
  ('ricota', 'Ricota', 140, 12.6, 3.8, 8.1, 'TACO 4ª ed.: Queijo, ricota'),
  ('creme-de-leite', 'Creme de leite', 221, 1.5, 4.5, 22.5, 'TACO 4ª ed.: Creme de Leite'),
  ('leite-condensado', 'Leite condensado', 313, 7.7, 57, 6.7, 'TACO 4ª ed.: Leite, condensado'),
  ('cafe', 'Café coado', 9, 0.7, 1.5, 0.1, 'TACO 4ª ed.: Café, infusão 10%'),
  ('agua-de-coco', 'Água de coco', 22, 0, 5.3, 0, 'TACO 4ª ed.: Coco, água de'),
  ('refrigerante-cola', 'Refrigerante de cola', 34, 0, 8.7, 0, 'TACO 4ª ed.: Refrigerante, tipo cola'),
  ('refrigerante-guarana', 'Refrigerante de guaraná', 39, 0, 10, 0, 'TACO 4ª ed.: Refrigerante, tipo guaraná'),
  ('isotonico', 'Bebida isotônica', 26, 0, 6.4, 0, 'TACO 4ª ed.: Bebida isotônica, sabores variados'),
  ('ovo-cozido', 'Ovo cozido', 146, 13.3, 0.6, 9.5, 'TACO 4ª ed.: Ovo, de galinha, inteiro, cozido/10minutos'),
  ('ovo-frito', 'Ovo frito', 240, 15.6, 1.2, 18.6, 'TACO 4ª ed.: Ovo, de galinha, inteiro, frito'),
  ('ovo-cru', 'Ovo inteiro, cru', 143, 13, 1.6, 8.9, 'TACO 4ª ed.: Ovo, de galinha, inteiro, cru'),
  ('clara-cozida', 'Clara de ovo, cozida', 59, 13.4, 0, 0.1, 'TACO 4ª ed.: Ovo, de galinha, clara, cozida/10minutos'),
  ('omelete-queijo', 'Omelete de queijo', 268, 15.6, 0.4, 22, 'TACO 4ª ed.: Omelete, de queijo'),
  ('acucar', 'Açúcar refinado', 387, 0.3, 99.5, 0, 'TACO 4ª ed.: Açúcar, refinado'),
  ('mel', 'Mel', 309, 0, 84, 0, 'TACO 4ª ed.: Mel, de abelha'),
  ('chocolate-meio-amargo', 'Chocolate meio amargo', 475, 4.9, 62.4, 29.9, 'TACO 4ª ed.: Chocolate, meio amargo'),
  ('doce-de-leite', 'Doce de leite', 306, 5.5, 59.5, 6, 'TACO 4ª ed.: Doce, de leite, cremoso'),
  ('achocolatado-po', 'Achocolatado em pó', 401, 4.2, 91.2, 2.2, 'TACO 4ª ed.: Achocolatado, pó'),
  ('maionese', 'Maionese', 302, 0.6, 7.9, 30.5, 'TACO 4ª ed.: Maionese, tradicional com ovos'),
  ('feijoada', 'Feijoada', 117, 8.7, 11.6, 6.5, 'TACO 4ª ed.: Feijoada'),
  ('feijao-tropeiro', 'Feijão tropeiro', 152, 10.2, 19.6, 6.8, 'TACO 4ª ed.: Feijão tropeiro mineiro'),
  ('macarrao-bolonhesa', 'Macarrão à bolonhesa', 120, 4.9, 22.5, 0.9, 'TACO 4ª ed.: Macarrão, molho bolognesa'),
  ('yakisoba', 'Yakisoba', 113, 7.5, 18.3, 2.6, 'TACO 4ª ed.: Yakisoba'),
  ('tabule', 'Tabule', 57, 2, 10.6, 1.2, 'TACO 4ª ed.: Tabule'),
  ('feijao-carioca', 'Feijão carioca, cozido', 76, 4.8, 13.6, 0.5, 'TACO 4ª ed.: Feijão, carioca, cozido'),
  ('feijao-preto', 'Feijão preto, cozido', 77, 4.5, 14, 0.5, 'TACO 4ª ed.: Feijão, preto, cozido'),
  ('lentilha', 'Lentilha, cozida', 93, 6.3, 16.3, 0.5, 'TACO 4ª ed.: Lentilha, cozida'),
  ('grao-de-bico-cru', 'Grão-de-bico, cru', 355, 21.2, 57.9, 5.4, 'TACO 4ª ed.: Grão-de-bico, cru'),
  ('ervilha', 'Ervilha enlatada', 74, 4.6, 13.4, 0.4, 'TACO 4ª ed.: Ervilha, enlatada, drenada'),
  ('tofu', 'Tofu', 64, 6.6, 2.1, 4, 'TACO 4ª ed.: Soja, queijo (tofu)'),
  ('amendoim', 'Amendoim torrado', 606, 22.5, 18.7, 54, 'TACO 4ª ed.: Amendoim, torrado, salgado'),
  ('bebida-soja', 'Bebida de soja', 39, 2.4, 4.3, 1.6, 'TACO 4ª ed.: Soja, extrato solúvel, natural, fluido'),
  ('castanha-caju', 'Castanha-de-caju', 570, 18.5, 29.1, 46.3, 'TACO 4ª ed.: Castanha-de-caju, torrada, salgada'),
  ('castanha-para', 'Castanha-do-pará', 643, 14.5, 15.1, 63.5, 'TACO 4ª ed.: Castanha-do-Brasil, crua'),
  ('amendoa', 'Amêndoa torrada', 581, 18.6, 29.5, 47.3, 'TACO 4ª ed.: Amêndoa, torrada, salgada'),
  ('noz', 'Noz', 620, 14, 18.4, 59.4, 'TACO 4ª ed.: Noz, crua'),
  ('linhaca', 'Linhaça', 495, 14.1, 43.3, 32.3, 'TACO 4ª ed.: Linhaça, semente'),
  ('coco', 'Coco', 406, 3.7, 10.4, 42, 'TACO 4ª ed.: Coco, cru')
on conflict (slug) do update set name = excluded.name, kcal = excluded.kcal, protein_g = excluded.protein_g,
  carbs_g = excluded.carbs_g, fat_g = excluded.fat_g, source = excluded.source, updated_at = now();

-- ===================== 0007_plan_profile.sql =====================
-- AFTERSTEP: corpo rápido e respostas de "Montar meu treino" no perfil.
-- Altura e tipo de físico pertencem à permissão Medidas (o app só envia com ela ligada).
-- Rodar depois de 0005 e 0006. Pode rodar de novo sem erro.

alter table public.profiles
  add column if not exists height_cm numeric(5,1) check (height_cm between 120 and 230),
  add column if not exists body_type text check (body_type in ('gordura', 'normal', 'definido', 'atletico')),
  add column if not exists session_minutes int check (session_minutes between 20 and 120),
  add column if not exists train_place text check (train_place in ('academia', 'casa'));

grant update (height_cm, body_type, session_minutes, train_place) on public.profiles to authenticated;

notify pgrst, 'reload schema';

-- ===================== 0008_goal_preferences.sql =====================
-- AFTERSTEP: objetivo "Reduzir gordura" e preferências do treino (objetivo secundário, atividades de que gosta, evitar impacto).
-- Preferências não são dado de saúde: ninguém informa doença, dor ou remédio aqui.
-- Rodar depois de 0007. Pode rodar de novo sem erro.

alter table public.profiles drop constraint if exists profiles_goal_check;
alter table public.profiles
  add constraint profiles_goal_check check (goal in ('hipertrofia', 'forca', 'condicionamento', 'saude', 'emagrecimento'));

alter table public.profiles
  add column if not exists preferences jsonb check (preferences is null or jsonb_typeof(preferences) = 'object');

grant update (preferences) on public.profiles to authenticated;

notify pgrst, 'reload schema';

-- ===================== 0009_gyms.sql =====================
-- AFTERSTEP: academias. Várias academias na mesma base, cada uma com marca, alunos, professores e dono.
-- Executar no SQL Editor do Supabase DEPOIS de 0001 a 0008. Pode ser executado mais de uma vez.
--
-- Privacidade (LGPD):
--   * O dono vê nome, papel, data de entrada e datas do último treino e do último check-in de cada membro,
--     e números agregados. Nunca vê cargas, medidas, nutrição ou dados de saúde.
--   * O professor só vê os treinos (data, ficha, séries) de quem ligou "Compartilhar treinos com professores".
--   * Medidas, nutrição e check-in de saúde nunca saem da conta da pessoa.

-- ---------- tabelas ----------
create table if not exists public.gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  brand_color text not null default '#b7f34d' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  logo_url text check (logo_url is null or (logo_url ~ '^https://' and char_length(logo_url) <= 500)),
  plan text not null default 'pro' check (plan in ('start', 'pro', 'business', 'enterprise')),
  seat_limit int not null default 300 check (seat_limit between 1 and 100000),
  join_code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.gym_members (
  gym_id uuid not null references public.gyms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'student' check (role in ('student', 'coach', 'owner')),
  share_training boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (gym_id, user_id)
);
-- Uma academia por pessoa (simplifica marca, painel e cobrança por aluno).
create unique index if not exists gym_members_one_gym on public.gym_members(user_id);

create table if not exists public.gym_checkins (
  id bigint generated always as identity primary key,
  gym_id uuid not null references public.gyms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  checked_at timestamptz not null default now()
);
create index if not exists gym_checkins_gym_time on public.gym_checkins(gym_id, checked_at);
create index if not exists gym_checkins_user_time on public.gym_checkins(user_id, checked_at);

-- O código da academia também é um convite de cadastro: quem cria a conta com ele já entra como aluno.
alter table public.invites add column if not exists gym_id uuid references public.gyms(id) on delete cascade;

-- Fichas enviadas por um professor.
alter table public.routines drop constraint if exists routines_origin_check;
alter table public.routines add constraint routines_origin_check check (origin in ('regras', 'manual', 'professor'));

-- ---------- RLS: leitura só do que é da própria pessoa; o resto passa pelas funções abaixo ----------
alter table public.gyms enable row level security;
alter table public.gym_members enable row level security;
alter table public.gym_checkins enable row level security;

create or replace function public.my_gym() returns uuid
language sql security definer stable set search_path = public as $$
  select gym_id from public.gym_members where user_id = auth.uid();
$$;

create or replace function public.my_gym_role() returns text
language sql security definer stable set search_path = public as $$
  select role from public.gym_members where user_id = auth.uid();
$$;

drop policy if exists gyms_read on public.gyms;
create policy gyms_read on public.gyms for select to authenticated using (id = public.my_gym() or public.is_admin());
drop policy if exists gym_members_own on public.gym_members;
create policy gym_members_own on public.gym_members for select to authenticated using (user_id = auth.uid());
drop policy if exists gym_checkins_own on public.gym_checkins;
create policy gym_checkins_own on public.gym_checkins for select to authenticated using (user_id = auth.uid());
grant select on public.gyms, public.gym_members, public.gym_checkins to authenticated;

-- ---------- vagas: só alunos contam (dono e professores não ocupam vaga) ----------
create or replace function public.gym_has_seat(p_gym uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select (select count(*) from public.gym_members where gym_id = p_gym and role = 'student')
       < coalesce((select seat_limit from public.gyms where id = p_gym), 0);
$$;
revoke execute on function public.gym_has_seat(uuid) from public, anon, authenticated;

-- O código da academia vale enquanto houver vaga, não por número de cadastros:
-- quem sai libera a vaga. Convites comuns seguem com o limite de usos de antes.
create or replace function public.enforce_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
  v_gym uuid;
begin
  select gym_id into v_gym from public.invites where code = v_code and not revoked;
  if v_gym is not null then
    if not public.gym_has_seat(v_gym) then raise exception 'gym_full'; end if;
    update public.invites set uses = uses + 1 where code = v_code;
    return new;
  end if;
  update public.invites set uses = uses + 1
   where code = v_code and not revoked and uses < max_uses;
  if not found then
    raise exception 'invite_invalid';
  end if;
  return new;
end $$;

create or replace function public.check_invite(p_code text) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.invites i
     where i.code = upper(trim(p_code)) and not i.revoked
       and case when i.gym_id is not null then public.gym_has_seat(i.gym_id) else i.uses < i.max_uses end
  );
$$;

-- ---------- cadastro com o código da academia ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
  v_gym uuid;
begin
  insert into public.profiles (id, invite_code) values (new.id, v_code);
  select gym_id into v_gym from public.invites where code = v_code;
  if v_gym is not null then
    insert into public.gym_members (gym_id, user_id, role) values (v_gym, new.id, 'student') on conflict do nothing;
  end if;
  return new;
end $$;

-- ---------- aluno ----------
-- A 0011 muda as colunas desta função; apagar antes deixa rodar o arquivo de novo.
drop function if exists public.my_gym_info();
create or replace function public.my_gym_info() returns table (
  id uuid, name text, brand_color text, logo_url text, role text, share_training boolean,
  join_code text, plan text, seat_limit int
) language sql security definer stable set search_path = public as $$
  select g.id, g.name, g.brand_color, g.logo_url, m.role, m.share_training,
         case when m.role in ('owner', 'coach') then g.join_code end,
         case when m.role = 'owner' then g.plan end,
         case when m.role = 'owner' then g.seat_limit end
    from public.gym_members m join public.gyms g on g.id = m.gym_id
   where m.user_id = auth.uid();
$$;

create or replace function public.join_gym(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_gym public.gyms;
begin
  if auth.uid() is null or not public.is_active() then raise exception 'not_authenticated'; end if;
  select g.* into v_gym from public.gyms g
    join public.invites i on i.gym_id = g.id and i.code = g.join_code
   where g.join_code = upper(trim(p_code)) and not i.revoked;
  if v_gym.id is null then raise exception 'gym_code_invalid'; end if;
  if exists (select 1 from public.gym_members where user_id = auth.uid()) then raise exception 'already_in_gym'; end if;
  if not public.gym_has_seat(v_gym.id) then raise exception 'gym_full'; end if;
  insert into public.gym_members (gym_id, user_id, role) values (v_gym.id, auth.uid(), 'student');
  return v_gym.id;
end $$;

create or replace function public.leave_gym() returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_gym_role() = 'owner' then raise exception 'owner_cannot_leave'; end if;
  delete from public.gym_members where user_id = auth.uid();
end $$;

create or replace function public.gym_set_sharing(p_share boolean) returns void
language sql security definer set search_path = public as $$
  update public.gym_members set share_training = p_share where user_id = auth.uid();
$$;

-- Check-in na academia. Com o código do QR da recepção, prova que a pessoa leu o QR de lá.
-- Um check-in a cada 3 horas: repetir devolve o horário do anterior.
create or replace function public.gym_checkin(p_code text default null) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare v_gym uuid := public.my_gym(); v_last timestamptz;
begin
  if v_gym is null then raise exception 'not_in_gym'; end if;
  if p_code is not null and not exists (select 1 from public.gyms where id = v_gym and join_code = upper(trim(p_code))) then
    raise exception 'gym_code_invalid';
  end if;
  select max(checked_at) into v_last from public.gym_checkins where user_id = auth.uid() and checked_at > now() - interval '3 hours';
  if v_last is not null then return v_last; end if;
  insert into public.gym_checkins (gym_id, user_id) values (v_gym, auth.uid()) returning checked_at into v_last;
  return v_last;
end $$;

-- ---------- dono ----------
create or replace function public.gym_overview(p_days int default 30) returns json
language plpgsql security definer stable set search_path = public as $$
declare v_gym uuid := public.my_gym(); v_from timestamptz := now() - make_interval(days => greatest(1, least(p_days, 366)));
begin
  if coalesce(public.my_gym_role(), '') <> 'owner' then raise exception 'forbidden'; end if;
  return (
    with m as (select * from public.gym_members where gym_id = v_gym),
    w as (select s.user_id, s.started_at from public.workout_sessions s join m on m.user_id = s.user_id
           where s.status = 'finished' and s.deleted_at is null and s.started_at >= v_from),
    c as (select checked_at, user_id from public.gym_checkins where gym_id = v_gym and checked_at >= v_from)
    select json_build_object(
      'members', (select count(*) from m),
      'students', (select count(*) from m where role = 'student'),
      'coaches', (select count(*) from m where role = 'coach'),
      'new_members', (select count(*) from m where joined_at >= v_from),
      'active', (select count(distinct u) from (select user_id u from w union select user_id from c) a),
      'workouts', (select count(*) from w),
      'checkins', (select count(*) from c),
      'by_hour', (select json_agg(coalesce(n, 0) order by h) from generate_series(0, 23) h
                   left join (select extract(hour from checked_at at time zone 'America/Sao_Paulo')::int hh, count(*) n from c group by 1) x on x.hh = h),
      'by_weekday', (select json_agg(coalesce(n, 0) order by d) from generate_series(0, 6) d
                   left join (select extract(dow from checked_at at time zone 'America/Sao_Paulo')::int dd, count(*) n from c group by 1) y on y.dd = d)
    )
  );
end $$;

-- A 0011 muda as colunas desta função; apagar antes deixa rodar o arquivo de novo.
drop function if exists public.gym_members_list();
create or replace function public.gym_members_list() returns table (
  user_id uuid, name text, role text, joined_at timestamptz, last_workout_at timestamptz, last_checkin_at timestamptz
) language plpgsql security definer stable set search_path = public as $$
declare v_gym uuid := public.my_gym();
begin
  if coalesce(public.my_gym_role(), '') <> 'owner' then raise exception 'forbidden'; end if;
  return query
    select m.user_id, coalesce(p.display_name, 'Sem nome'), m.role, m.joined_at,
           (select max(s.started_at) from public.workout_sessions s
             where s.user_id = m.user_id and s.status = 'finished' and s.deleted_at is null),
           (select max(k.checked_at) from public.gym_checkins k where k.user_id = m.user_id and k.gym_id = v_gym)
      from public.gym_members m join public.profiles p on p.id = m.user_id
     where m.gym_id = v_gym
     order by m.joined_at desc;
end $$;

create or replace function public.gym_set_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.my_gym_role(), '') <> 'owner' then raise exception 'forbidden'; end if;
  if p_role not in ('student', 'coach') then raise exception 'role_invalid'; end if;
  update public.gym_members set role = p_role
   where gym_id = public.my_gym() and user_id = p_user and role <> 'owner';
end $$;

create or replace function public.gym_remove_member(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.my_gym_role(), '') <> 'owner' then raise exception 'forbidden'; end if;
  delete from public.gym_members where gym_id = public.my_gym() and user_id = p_user and role <> 'owner';
end $$;

create or replace function public.gym_update_brand(p_name text, p_color text, p_logo_url text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.my_gym_role(), '') <> 'owner' then raise exception 'forbidden'; end if;
  update public.gyms set name = trim(p_name), brand_color = lower(p_color), logo_url = nullif(trim(coalesce(p_logo_url, '')), '')
   where id = public.my_gym();
end $$;

-- Troca o código (ex.: vazou). O antigo deixa de valer para cadastro e para entrar.
create or replace function public.gym_rotate_code() returns text
language plpgsql security definer set search_path = public as $$
declare v_gym public.gyms; v_code text := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
begin
  if coalesce(public.my_gym_role(), '') <> 'owner' then raise exception 'forbidden'; end if;
  select * into v_gym from public.gyms where id = public.my_gym();
  update public.invites set revoked = true where gym_id = v_gym.id;
  insert into public.invites (code, max_uses, gym_id) values (v_code, v_gym.seat_limit, v_gym.id);
  update public.gyms set join_code = v_code where id = v_gym.id;
  return v_code;
end $$;

-- ---------- professor ----------
-- Só o papel professor: o dono nunca vê treino nem carga de aluno, nem de quem compartilha.
-- A 0011 muda as colunas desta função; apagar antes deixa rodar o arquivo de novo.
drop function if exists public.coach_students();
create or replace function public.coach_students() returns table (
  user_id uuid, name text, last_workout_at timestamptz, workouts_30d bigint
) language plpgsql security definer stable set search_path = public as $$
begin
  if coalesce(public.my_gym_role(), '') <> 'coach' then raise exception 'forbidden'; end if;
  return query
    select m.user_id, coalesce(p.display_name, 'Sem nome'),
           (select max(s.started_at) from public.workout_sessions s where s.user_id = m.user_id and s.status = 'finished' and s.deleted_at is null),
           (select count(*) from public.workout_sessions s where s.user_id = m.user_id and s.status = 'finished'
              and s.deleted_at is null and s.started_at >= now() - interval '30 days')
      from public.gym_members m join public.profiles p on p.id = m.user_id
     where m.gym_id = public.my_gym() and m.share_training and m.user_id <> auth.uid()
     order by 3 desc nulls last;
end $$;

create or replace function public.coach_student_workouts(p_student uuid, p_limit int default 10) returns table (
  started_at timestamptz, routine_name text, sets bigint, best_load numeric
) language plpgsql security definer stable set search_path = public as $$
begin
  if coalesce(public.my_gym_role(), '') <> 'coach' then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.gym_members where gym_id = public.my_gym() and user_id = p_student and share_training) then
    raise exception 'not_shared';
  end if;
  return query
    select s.started_at, s.routine_name,
           (select count(*) from public.set_logs l where l.session_id = s.id and l.deleted_at is null),
           (select max(l.load_kg) from public.set_logs l where l.session_id = s.id and l.deleted_at is null)
      from public.workout_sessions s
     where s.user_id = p_student and s.status = 'finished' and s.deleted_at is null
     order by s.started_at desc limit greatest(1, least(p_limit, 50));
end $$;

-- Copia uma ficha do próprio professor para o aluno. O aluno recebe na próxima sincronização.
create or replace function public.coach_send_routine(p_routine uuid, p_student uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_new uuid := gen_random_uuid(); v_src public.routines;
begin
  if coalesce(public.my_gym_role(), '') <> 'coach' then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.gym_members where gym_id = public.my_gym() and user_id = p_student and share_training) then
    raise exception 'not_shared';
  end if;
  select * into v_src from public.routines where id = p_routine and user_id = auth.uid() and deleted_at is null;
  if v_src.id is null then raise exception 'routine_not_found'; end if;
  insert into public.routines (id, user_id, name, day_of_week, origin, position, updated_at)
    values (v_new, p_student, v_src.name, null, 'professor', 0, now());
  insert into public.routine_exercises (id, user_id, routine_id, exercise_id, position, sets, reps_min, reps_max, rest_seconds, updated_at)
    select gen_random_uuid(), p_student, v_new, e.exercise_id, e.position, e.sets, e.reps_min, e.reps_max, e.rest_seconds, now()
      from public.routine_exercises e where e.routine_id = p_routine and e.deleted_at is null;
  return v_new;
end $$;

-- ---------- administrador da plataforma ----------
create or replace function public.admin_create_gym(p_name text, p_plan text, p_seats int, p_owner uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_gym uuid; v_code text := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  insert into public.gyms (name, plan, seat_limit, join_code) values (trim(p_name), p_plan, p_seats, v_code) returning id into v_gym;
  insert into public.invites (code, max_uses, gym_id) values (v_code, p_seats, v_gym);
  delete from public.gym_members where user_id = p_owner;
  insert into public.gym_members (gym_id, user_id, role) values (v_gym, p_owner, 'owner');
  return v_code;
end $$;

-- A 0011 muda as colunas desta função; apagar antes deixa rodar o arquivo de novo.
drop function if exists public.admin_list_gyms();
create or replace function public.admin_list_gyms() returns table (
  id uuid, name text, plan text, seat_limit int, members bigint, join_code text, created_at timestamptz
) language plpgsql security definer stable set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query select g.id, g.name, g.plan, g.seat_limit,
                      (select count(*) from public.gym_members m where m.gym_id = g.id), g.join_code, g.created_at
                 from public.gyms g order by g.created_at desc;
end $$;

create or replace function public.admin_update_gym_plan(p_gym uuid, p_plan text, p_seats int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.gyms set plan = p_plan, seat_limit = p_seats where id = p_gym;
  -- No código da academia o que limita é a vaga (gym_has_seat); max_uses só respeita o limite da tabela.
  update public.invites set max_uses = least(1000, greatest(1, p_seats)) where gym_id = p_gym and not revoked;
end $$;

revoke execute on function public.my_gym(), public.my_gym_role(), public.my_gym_info(), public.join_gym(text),
  public.leave_gym(), public.gym_set_sharing(boolean), public.gym_checkin(text), public.gym_overview(int),
  public.gym_members_list(), public.gym_set_role(uuid, text), public.gym_remove_member(uuid),
  public.gym_update_brand(text, text, text), public.gym_rotate_code(), public.coach_students(),
  public.coach_student_workouts(uuid, int), public.coach_send_routine(uuid, uuid),
  public.admin_create_gym(text, text, int, uuid), public.admin_list_gyms(), public.admin_update_gym_plan(uuid, text, int)
  from public, anon;
grant execute on function public.my_gym(), public.my_gym_role(), public.my_gym_info(), public.join_gym(text),
  public.leave_gym(), public.gym_set_sharing(boolean), public.gym_checkin(text), public.gym_overview(int),
  public.gym_members_list(), public.gym_set_role(uuid, text), public.gym_remove_member(uuid),
  public.gym_update_brand(text, text, text), public.gym_rotate_code(), public.coach_students(),
  public.coach_student_workouts(uuid, int), public.coach_send_routine(uuid, uuid),
  public.admin_create_gym(text, text, int, uuid), public.admin_list_gyms(), public.admin_update_gym_plan(uuid, text, int)
  to authenticated;

notify pgrst, 'reload schema';

-- ===================== 0010_grants.sql =====================
-- AFTERSTEP: acesso explícito do app às tabelas que vieram da 0001 e da 0002.
-- O Supabase costuma dar esse acesso sozinho a toda tabela nova; aqui ele fica escrito,
-- para não depender da configuração do projeto. A RLS continua limitando cada pessoa às próprias linhas.
-- Pode ser executado mais de uma vez sem erro.

grant select, insert, update on public.routines, public.routine_exercises, public.workout_sessions, public.set_logs, public.water_logs
  to authenticated;
grant select on public.profiles, public.exercises to authenticated;
notify pgrst, 'reload schema';

-- ===================== 0011_gym_roles.sql =====================
-- AFTERSTEP: quem convida quem, foto de perfil, perfil do professor, paletas e um professor por aluno no dia.
-- Executar DEPOIS de 0001 a 0010. Pode ser executado mais de uma vez.
--
-- Fluxo:
--   * O administrador do app cria a academia e recebe um convite de DONO (1 uso). Ele não administra a academia.
--   * O dono cria convites de PROFESSOR e de ALUNO, escolhendo quantas pessoas podem usar cada um.
--   * O professor cria convites de ALUNO. Aluno ocupa vaga do plano; dono e professor, não.
--   * O dono de uma academia não cria outra academia (só o administrador do app cria).
--   * Um aluno é atendido por um professor por dia: quem atende primeiro fica com ele até o fim do dia.
-- Fotos: cada pessoa põe a própria. Dono e professores veem a foto de quem é da mesma academia.

-- ---------- colunas novas ----------
alter table public.invites add column if not exists gym_role text;
alter table public.invites drop constraint if exists invites_gym_role_check;
alter table public.invites add constraint invites_gym_role_check check (gym_role is null or gym_role in ('owner', 'coach', 'student'));
alter table public.invites add column if not exists created_by uuid references auth.users(id) on delete set null;

alter table public.profiles add column if not exists avatar text;
alter table public.profiles drop constraint if exists profiles_avatar_check;
alter table public.profiles add constraint profiles_avatar_check
  check (avatar is null or (avatar ~ '^data:image/(webp|jpeg|png);base64,' and char_length(avatar) <= 150000));
alter table public.profiles add column if not exists bio text;
alter table public.profiles drop constraint if exists profiles_bio_check;
alter table public.profiles add constraint profiles_bio_check check (bio is null or char_length(bio) <= 280);
alter table public.profiles add column if not exists cref text;
alter table public.profiles drop constraint if exists profiles_cref_check;
alter table public.profiles add constraint profiles_cref_check check (cref is null or char_length(cref) <= 24);

alter table public.gyms add column if not exists logo_data text;
alter table public.gyms drop constraint if exists gyms_logo_data_check;
alter table public.gyms add constraint gyms_logo_data_check
  check (logo_data is null or (logo_data ~ '^data:image/(webp|jpeg|png);base64,' and char_length(logo_data) <= 250000));
alter table public.gyms add column if not exists palette text not null default 'lima';
alter table public.gyms drop constraint if exists gyms_palette_check;
alter table public.gyms add constraint gyms_palette_check
  check (palette in ('lima', 'oceano', 'brasa', 'uva', 'ouro', 'rosa', 'menta', 'gelo'));

create table if not exists public.coach_assignments (
  gym_id uuid not null references public.gyms(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  coach_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (student_id, day)
);
alter table public.coach_assignments enable row level security;
drop policy if exists coach_assignments_own on public.coach_assignments;
create policy coach_assignments_own on public.coach_assignments for select to authenticated
  using (student_id = auth.uid() or coach_id = auth.uid());
grant select on public.coach_assignments to authenticated;

-- ---------- ajudantes ----------
create or replace function public.gym_today() returns date
language sql stable as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

create or replace function public.palette_color(p_palette text) returns text
language sql immutable as $$
  select case p_palette
    when 'oceano' then '#48c9de' when 'brasa' then '#ff9c55' when 'uva' then '#c3b0ff' when 'ouro' then '#ffd23f'
    when 'rosa' then '#ff6b8a' when 'menta' then '#5ee6a8' when 'gelo' then '#f3f4f5' else '#b7f34d' end
$$;

create or replace function public.new_code() returns text
language sql volatile as $$ select upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)) $$;

-- Um convite de academia vale? O código da recepção (gyms.join_code) só depende de vaga;
-- os outros têm número de usos, e o de aluno também precisa de vaga.
create or replace function public.gym_invite_ok(p_code text) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.invites i join public.gyms g on g.id = i.gym_id
     where i.code = upper(trim(p_code)) and not i.revoked
       and case
             when i.code = g.join_code then public.gym_has_seat(g.id)
             when coalesce(i.gym_role, 'student') = 'student' then i.uses < i.max_uses and public.gym_has_seat(g.id)
             else i.uses < i.max_uses
           end
  );
$$;
revoke execute on function public.gym_invite_ok(text) from public, anon, authenticated;

-- ---------- cadastro ----------
create or replace function public.enforce_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
  v_gym uuid; v_role text;
begin
  select gym_id, coalesce(gym_role, 'student') into v_gym, v_role from public.invites where code = v_code and not revoked;
  if v_gym is not null then
    if not public.gym_invite_ok(v_code) then
      raise exception '%', case when v_role = 'student' and not public.gym_has_seat(v_gym) then 'gym_full' else 'invite_invalid' end;
    end if;
    update public.invites set uses = uses + 1 where code = v_code;
    return new;
  end if;
  update public.invites set uses = uses + 1
   where code = v_code and not revoked and uses < max_uses;
  if not found then
    raise exception 'invite_invalid';
  end if;
  return new;
end $$;

create or replace function public.check_invite(p_code text) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.invites i where i.code = upper(trim(p_code)) and not i.revoked and i.gym_id is null and i.uses < i.max_uses)
      or public.gym_invite_ok(p_code);
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
  v_gym uuid; v_role text;
begin
  insert into public.profiles (id, invite_code) values (new.id, v_code);
  select gym_id, coalesce(gym_role, 'student') into v_gym, v_role from public.invites where code = v_code;
  if v_gym is not null then
    insert into public.gym_members (gym_id, user_id, role) values (v_gym, new.id, v_role) on conflict do nothing;
  end if;
  return new;
end $$;

-- Quem já tem conta entra com qualquer convite da academia (o papel vem do convite).
create or replace function public.join_gym(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_code text := upper(trim(p_code)); v_gym uuid; v_role text;
begin
  if auth.uid() is null or not public.is_active() then raise exception 'not_authenticated'; end if;
  select gym_id, coalesce(gym_role, 'student') into v_gym, v_role from public.invites where code = v_code and not revoked and gym_id is not null;
  if v_gym is null then raise exception 'gym_code_invalid'; end if;
  if exists (select 1 from public.gym_members where user_id = auth.uid()) then raise exception 'already_in_gym'; end if;
  if not public.gym_invite_ok(v_code) then
    raise exception '%', case when v_role = 'student' and not public.gym_has_seat(v_gym) then 'gym_full' else 'gym_code_invalid' end;
  end if;
  update public.invites set uses = uses + 1 where code = v_code;
  insert into public.gym_members (gym_id, user_id, role) values (v_gym, auth.uid(), v_role);
  return v_gym;
end $$;

-- ---------- perfil público (foto, apresentação e CREF do professor) ----------
create or replace function public.profile_set_card(p_avatar text, p_bio text, p_cref text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.profiles
     set avatar = case when p_avatar is null then avatar when p_avatar = '' then null else p_avatar end,
         bio = nullif(trim(coalesce(p_bio, '')), ''),
         cref = nullif(upper(trim(coalesce(p_cref, ''))), '')
   where id = auth.uid();
end $$;

-- ---------- academia: informações com paleta e logo ----------
drop function if exists public.my_gym_info();
create function public.my_gym_info() returns table (
  id uuid, name text, brand_color text, logo_url text, role text, share_training boolean,
  join_code text, plan text, seat_limit int, palette text
) language sql security definer stable set search_path = public as $$
  select g.id, g.name, g.brand_color, coalesce(g.logo_data, g.logo_url), m.role, m.share_training,
         case when m.role in ('owner', 'coach') then g.join_code end,
         case when m.role = 'owner' then g.plan end,
         case when m.role = 'owner' then g.seat_limit end,
         g.palette
    from public.gym_members m join public.gyms g on g.id = m.gym_id
   where m.user_id = auth.uid();
$$;

-- Nome, paleta e logo. p_logo: null mantém, '' tira, data:image/... troca.
create or replace function public.gym_set_brand(p_name text, p_palette text, p_logo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.my_gym_role(), '') <> 'owner' then raise exception 'forbidden'; end if;
  update public.gyms
     set name = trim(p_name), palette = p_palette, brand_color = public.palette_color(p_palette),
         logo_data = case when p_logo is null then logo_data when p_logo = '' then null else p_logo end,
         logo_url = case when p_logo is null then logo_url else null end
   where id = public.my_gym();
end $$;

-- A equipe que o aluno vê: professores da academia, com foto e apresentação.
create or replace function public.gym_coaches() returns table (user_id uuid, name text, avatar text, bio text, cref text)
language sql security definer stable set search_path = public as $$
  select m.user_id, coalesce(p.display_name, 'Professor'), p.avatar, p.bio, p.cref
    from public.gym_members m join public.profiles p on p.id = m.user_id
   where m.gym_id = public.my_gym() and m.role = 'coach'
   order by 2;
$$;

-- O professor que atende o aluno hoje (ou nenhum).
create or replace function public.my_coach_today() returns table (user_id uuid, name text, avatar text, bio text, cref text)
language sql security definer stable set search_path = public as $$
  select a.coach_id, coalesce(p.display_name, 'Professor'), p.avatar, p.bio, p.cref
    from public.coach_assignments a join public.profiles p on p.id = a.coach_id
   where a.student_id = auth.uid() and a.day = public.gym_today() and a.gym_id = public.my_gym();
$$;

-- ---------- convites da academia ----------
create or replace function public.gym_invites_list() returns table (
  code text, role text, max_uses int, uses int, revoked boolean, created_at timestamptz, created_by_name text
) language plpgsql security definer stable set search_path = public as $$
declare v_role text := coalesce(public.my_gym_role(), '');
begin
  if v_role not in ('owner', 'coach') then raise exception 'forbidden'; end if;
  return query
    select i.code, coalesce(i.gym_role, 'student'), i.max_uses, i.uses, i.revoked, i.created_at, coalesce(p.display_name, '')
      from public.invites i
      join public.gyms g on g.id = i.gym_id
      left join public.profiles p on p.id = i.created_by
     where i.gym_id = public.my_gym() and i.code <> g.join_code and coalesce(i.gym_role, 'student') <> 'owner'
       and (v_role = 'owner' or i.created_by = auth.uid())
     order by i.revoked, i.created_at desc;
end $$;

create or replace function public.gym_create_invite(p_role text, p_uses int) returns text
language plpgsql security definer set search_path = public as $$
declare v_role text := coalesce(public.my_gym_role(), ''); v_code text := public.new_code();
begin
  if v_role = 'owner' and p_role not in ('coach', 'student') then raise exception 'role_invalid'; end if;
  if v_role = 'coach' and p_role <> 'student' then raise exception 'forbidden'; end if;
  if v_role not in ('owner', 'coach') then raise exception 'forbidden'; end if;
  insert into public.invites (code, max_uses, gym_id, gym_role, created_by)
    values (v_code, greatest(1, least(coalesce(p_uses, 1), 1000)), public.my_gym(), p_role, auth.uid());
  return v_code;
end $$;

create or replace function public.gym_revoke_invite(p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare v_role text := coalesce(public.my_gym_role(), '');
begin
  if v_role not in ('owner', 'coach') then raise exception 'forbidden'; end if;
  update public.invites i set revoked = true
    from public.gyms g
   where g.id = i.gym_id and i.code = upper(trim(p_code)) and i.gym_id = public.my_gym() and i.code <> g.join_code
     and coalesce(i.gym_role, 'student') <> 'owner' and (v_role = 'owner' or i.created_by = auth.uid());
end $$;

-- ---------- dono: lista com foto ----------
drop function if exists public.gym_members_list();
create function public.gym_members_list() returns table (
  user_id uuid, name text, role text, joined_at timestamptz, last_workout_at timestamptz, last_checkin_at timestamptz, avatar text
) language plpgsql security definer stable set search_path = public as $$
declare v_gym uuid := public.my_gym();
begin
  if coalesce(public.my_gym_role(), '') <> 'owner' then raise exception 'forbidden'; end if;
  return query
    select m.user_id, coalesce(p.display_name, 'Sem nome'), m.role, m.joined_at,
           (select max(s.started_at) from public.workout_sessions s
             where s.user_id = m.user_id and s.status = 'finished' and s.deleted_at is null),
           (select max(k.checked_at) from public.gym_checkins k where k.user_id = m.user_id and k.gym_id = v_gym),
           p.avatar
      from public.gym_members m join public.profiles p on p.id = m.user_id
     where m.gym_id = v_gym
     order by m.joined_at desc;
end $$;

-- ---------- professor: um por aluno no dia ----------
drop function if exists public.coach_students();
create function public.coach_students() returns table (
  user_id uuid, name text, last_workout_at timestamptz, workouts_30d bigint, avatar text, coach_today text, mine_today boolean
) language plpgsql security definer stable set search_path = public as $$
begin
  if coalesce(public.my_gym_role(), '') <> 'coach' then raise exception 'forbidden'; end if;
  return query
    select m.user_id, coalesce(p.display_name, 'Sem nome'),
           (select max(s.started_at) from public.workout_sessions s where s.user_id = m.user_id and s.status = 'finished' and s.deleted_at is null),
           (select count(*) from public.workout_sessions s where s.user_id = m.user_id and s.status = 'finished'
              and s.deleted_at is null and s.started_at >= now() - interval '30 days'),
           p.avatar,
           (select coalesce(cp.display_name, 'Professor') from public.coach_assignments a join public.profiles cp on cp.id = a.coach_id
             where a.student_id = m.user_id and a.day = public.gym_today()),
           exists (select 1 from public.coach_assignments a where a.student_id = m.user_id and a.day = public.gym_today() and a.coach_id = auth.uid())
      from public.gym_members m join public.profiles p on p.id = m.user_id
     where m.gym_id = public.my_gym() and m.share_training and m.user_id <> auth.uid() and m.role = 'student'
     order by 3 desc nulls last;
end $$;

-- Atende o aluno hoje. Se outro professor já atende, recusa.
create or replace function public.coach_claim_student(p_student uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_other uuid;
begin
  if coalesce(public.my_gym_role(), '') <> 'coach' then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.gym_members where gym_id = public.my_gym() and user_id = p_student and share_training and role = 'student') then
    raise exception 'not_shared';
  end if;
  select coach_id into v_other from public.coach_assignments where student_id = p_student and day = public.gym_today();
  if v_other is not null and v_other <> auth.uid() then raise exception 'student_taken'; end if;
  insert into public.coach_assignments (gym_id, student_id, coach_id, day)
    values (public.my_gym(), p_student, auth.uid(), public.gym_today())
    on conflict (student_id, day) do nothing;
end $$;

create or replace function public.coach_release_student(p_student uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.coach_assignments where student_id = p_student and day = public.gym_today() and coach_id = auth.uid();
$$;

-- Mandar ficha conta como atender: o aluno fica com este professor hoje.
create or replace function public.coach_send_routine(p_routine uuid, p_student uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_new uuid := gen_random_uuid(); v_src public.routines;
begin
  perform public.coach_claim_student(p_student);
  select * into v_src from public.routines where id = p_routine and user_id = auth.uid() and deleted_at is null;
  if v_src.id is null then raise exception 'routine_not_found'; end if;
  insert into public.routines (id, user_id, name, day_of_week, origin, position, updated_at)
    values (v_new, p_student, v_src.name, null, 'professor', 0, now());
  insert into public.routine_exercises (id, user_id, routine_id, exercise_id, position, sets, reps_min, reps_max, rest_seconds, updated_at)
    select gen_random_uuid(), p_student, v_new, e.exercise_id, e.position, e.sets, e.reps_min, e.reps_max, e.rest_seconds, now()
      from public.routine_exercises e where e.routine_id = p_routine and e.deleted_at is null;
  return v_new;
end $$;

-- ---------- administrador do app: cria a academia e o convite do dono ----------
drop function if exists public.admin_create_gym(text, text, int, uuid);
create or replace function public.admin_create_gym(p_name text, p_plan text, p_seats int) returns text
language plpgsql security definer set search_path = public as $$
declare v_gym uuid; v_join text := public.new_code(); v_owner text := public.new_code();
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  insert into public.gyms (name, plan, seat_limit, join_code) values (trim(p_name), p_plan, p_seats, v_join) returning id into v_gym;
  insert into public.invites (code, max_uses, gym_id, gym_role, created_by) values (v_join, least(1000, greatest(1, p_seats)), v_gym, 'student', auth.uid());
  insert into public.invites (code, max_uses, gym_id, gym_role, created_by) values (v_owner, 1, v_gym, 'owner', auth.uid());
  return v_owner;
end $$;

-- Novo convite de dono (o anterior, se não usado, deixa de valer).
create or replace function public.admin_owner_invite(p_gym uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_code text := public.new_code();
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.invites set revoked = true where gym_id = p_gym and gym_role = 'owner' and uses = 0;
  insert into public.invites (code, max_uses, gym_id, gym_role, created_by) values (v_code, 1, p_gym, 'owner', auth.uid());
  return v_code;
end $$;

drop function if exists public.admin_list_gyms();
create function public.admin_list_gyms() returns table (
  id uuid, name text, plan text, seat_limit int, members bigint, join_code text, created_at timestamptz,
  owner_name text, owner_invite text
) language plpgsql security definer stable set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query select g.id, g.name, g.plan, g.seat_limit,
                      (select count(*) from public.gym_members m where m.gym_id = g.id), g.join_code, g.created_at,
                      (select coalesce(p.display_name, 'Dono') from public.gym_members m join public.profiles p on p.id = m.user_id
                        where m.gym_id = g.id and m.role = 'owner' order by m.joined_at limit 1),
                      (select i.code from public.invites i where i.gym_id = g.id and i.gym_role = 'owner' and not i.revoked and i.uses < i.max_uses
                        order by i.created_at desc limit 1)
                 from public.gyms g order by g.created_at desc;
end $$;

-- Trocar o código da recepção não derruba os convites de professor, de aluno nem o do dono.
create or replace function public.gym_rotate_code() returns text
language plpgsql security definer set search_path = public as $$
declare v_gym public.gyms; v_code text := public.new_code();
begin
  if coalesce(public.my_gym_role(), '') <> 'owner' then raise exception 'forbidden'; end if;
  select * into v_gym from public.gyms where id = public.my_gym();
  update public.invites set revoked = true where code = v_gym.join_code;
  insert into public.invites (code, max_uses, gym_id, gym_role, created_by)
    values (v_code, least(1000, greatest(1, v_gym.seat_limit)), v_gym.id, 'student', auth.uid());
  update public.gyms set join_code = v_code where id = v_gym.id;
  return v_code;
end $$;

-- Mudar o plano mexe só no código da recepção; os convites com número de usos ficam como o dono criou.
create or replace function public.admin_update_gym_plan(p_gym uuid, p_plan text, p_seats int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.gyms set plan = p_plan, seat_limit = p_seats where id = p_gym;
  update public.invites i set max_uses = least(1000, greatest(1, p_seats))
    from public.gyms g where g.id = p_gym and i.code = g.join_code;
end $$;

-- ---------- permissões ----------
revoke execute on function public.gym_today(), public.palette_color(text), public.new_code() from public, anon;
grant execute on function public.gym_today(), public.palette_color(text), public.new_code() to authenticated;
revoke execute on function public.check_invite(text) from public;
grant execute on function public.check_invite(text) to anon, authenticated;
revoke execute on function public.join_gym(text), public.profile_set_card(text, text, text), public.my_gym_info(),
  public.gym_set_brand(text, text, text), public.gym_coaches(), public.my_coach_today(), public.gym_invites_list(),
  public.gym_create_invite(text, int), public.gym_revoke_invite(text), public.gym_members_list(), public.coach_students(),
  public.coach_claim_student(uuid), public.coach_release_student(uuid), public.coach_send_routine(uuid, uuid),
  public.admin_create_gym(text, text, int), public.admin_owner_invite(uuid), public.admin_list_gyms()
  from public, anon;
grant execute on function public.join_gym(text), public.profile_set_card(text, text, text), public.my_gym_info(),
  public.gym_set_brand(text, text, text), public.gym_coaches(), public.my_coach_today(), public.gym_invites_list(),
  public.gym_create_invite(text, int), public.gym_revoke_invite(text), public.gym_members_list(), public.coach_students(),
  public.coach_claim_student(uuid), public.coach_release_student(uuid), public.coach_send_routine(uuid, uuid),
  public.admin_create_gym(text, text, int), public.admin_owner_invite(uuid), public.admin_list_gyms()
  to authenticated;

notify pgrst, 'reload schema';

-- ===================== 0012_nutrition_ml_menus.sql =====================
-- AFTERSTEP 0012: líquidos em ml e cardápio de exemplo enviado pelo professor.
-- Pode ser executado mais de uma vez sem erro.

-- ---------- registros de refeição: a porção pode estar em ml ----------
-- Cada líquido tem um peso diferente; bebidas são registradas em ml. Os registros antigos ficam em gramas.
alter table public.meal_entries add column if not exists unit text not null default 'g';
alter table public.meal_entries drop constraint if exists meal_entries_unit_check;
alter table public.meal_entries add constraint meal_entries_unit_check check (unit in ('g', 'ml'));

-- ---------- cardápio de exemplo do professor ----------
-- O professor monta no app um cardápio de exemplo e manda para o aluno que atende.
-- Só o aluno e o professor que mandou leem. O dono da academia não vê (é dado de nutrição).
create table if not exists public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  coach_id uuid not null references auth.users(id) on delete cascade,
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and octet_length(plan::text) <= 20000),
  note text check (note is null or char_length(note) <= 280),
  created_at timestamptz not null default now(),
  dismissed_at timestamptz
);
create index if not exists meal_plans_student on public.meal_plans (student_id, created_at desc);
alter table public.meal_plans enable row level security;
drop policy if exists meal_plans_read on public.meal_plans;
create policy meal_plans_read on public.meal_plans for select to authenticated
  using (student_id = auth.uid() or coach_id = auth.uid());
grant select on public.meal_plans to authenticated;

-- Mandar cardápio conta como atender: as mesmas regras de coach_claim_student
-- (é professor, o aluno é da academia e compartilha, ninguém mais está com ele hoje).
create or replace function public.coach_send_meal_plan(p_student uuid, p_plan jsonb, p_note text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.coach_claim_student(p_student);
  if p_plan is null or jsonb_typeof(p_plan) <> 'object' or octet_length(p_plan::text) > 20000 then raise exception 'plan_invalid'; end if;
  if p_note is not null and char_length(p_note) > 280 then raise exception 'note_too_long'; end if;
  insert into public.meal_plans (gym_id, student_id, coach_id, plan, note)
    values (public.my_gym(), p_student, auth.uid(), p_plan, nullif(trim(p_note), ''))
    returning id into v_id;
  return v_id;
end $$;

create or replace function public.my_meal_plans() returns table (id uuid, plan jsonb, note text, created_at timestamptz, coach_name text)
language sql security definer stable set search_path = public as $$
  select m.id, m.plan, m.note, m.created_at, coalesce(nullif(p.display_name, ''), 'Professor')
    from public.meal_plans m left join public.profiles p on p.id = m.coach_id
   where m.student_id = auth.uid() and m.dismissed_at is null
   order by m.created_at desc
   limit 5;
$$;

create or replace function public.dismiss_meal_plan(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.meal_plans set dismissed_at = now() where id = p_id and student_id = auth.uid();
$$;

revoke execute on function public.coach_send_meal_plan(uuid, jsonb, text), public.my_meal_plans(), public.dismiss_meal_plan(uuid) from public, anon;
grant execute on function public.coach_send_meal_plan(uuid, jsonb, text), public.my_meal_plans(), public.dismiss_meal_plan(uuid) to authenticated;

notify pgrst, 'reload schema';

-- ===================== 0013_admin_gyms.sql =====================
-- AFTERSTEP 0013: o administrador do app edita qualquer academia e vê mais de cada uma.
-- O dono continua editando só a dele (gym_set_brand). Nada aqui mostra treino, carga, medida ou nutrição:
-- só contagens de pessoas e de check-ins na recepção.

-- Nome, paleta e logo de qualquer academia (as mesmas regras do dono).
create or replace function public.admin_update_gym(p_gym uuid, p_name text, p_palette text, p_logo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.gyms where id = p_gym) then raise exception 'gym_not_found'; end if;
  update public.gyms
     set name = trim(p_name), palette = p_palette, brand_color = public.palette_color(p_palette),
         logo_data = case when p_logo is null then logo_data when p_logo = '' then null else p_logo end,
         logo_url = case when p_logo is null then logo_url else null end
   where id = p_gym;
end $$;

-- Lista do admin com marca, professores, alunos e movimento dos últimos 30 dias.
drop function if exists public.admin_list_gyms();
create function public.admin_list_gyms() returns table (
  id uuid, name text, plan text, seat_limit int, members bigint, join_code text, created_at timestamptz,
  owner_name text, owner_invite text,
  palette text, logo_url text, coaches bigint, students bigint, checkins_30d bigint, active_30d bigint
) language plpgsql security definer stable set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query select g.id, g.name, g.plan, g.seat_limit,
                      (select count(*) from public.gym_members m where m.gym_id = g.id), g.join_code, g.created_at,
                      (select coalesce(p.display_name, 'Dono') from public.gym_members m join public.profiles p on p.id = m.user_id
                        where m.gym_id = g.id and m.role = 'owner' order by m.joined_at limit 1),
                      (select i.code from public.invites i where i.gym_id = g.id and i.gym_role = 'owner' and not i.revoked and i.uses < i.max_uses
                        order by i.created_at desc limit 1),
                      g.palette, coalesce(g.logo_data, g.logo_url),
                      (select count(*) from public.gym_members m where m.gym_id = g.id and m.role = 'coach'),
                      (select count(*) from public.gym_members m where m.gym_id = g.id and m.role = 'student'),
                      (select count(*) from public.gym_checkins c where c.gym_id = g.id and c.checked_at > now() - interval '30 days'),
                      (select count(distinct c.user_id) from public.gym_checkins c where c.gym_id = g.id and c.checked_at > now() - interval '30 days')
                 from public.gyms g order by g.created_at desc;
end $$;

revoke execute on function public.admin_update_gym(uuid, text, text, text), public.admin_list_gyms() from public, anon;
grant execute on function public.admin_update_gym(uuid, text, text, text), public.admin_list_gyms() to authenticated;

notify pgrst, 'reload schema';

-- ===================== 0014_about_you.sql =====================
-- 0014: "Sobre você" no perfil (sexo, ano de nascimento, condicionamento e hábitos) e exercícios novos.
-- Hábitos (fumo e álcool) são dado de saúde: o app só envia com a permissão Dados de saúde ligada.
-- Nenhuma função de academia, professor ou admin devolve estas colunas.

alter table public.profiles
  add column if not exists sex text check (sex in ('feminino', 'masculino')),
  add column if not exists birth_year int check (birth_year between 1920 and 2014),
  add column if not exists fitness text check (fitness in ('baixo', 'medio', 'alto')),
  add column if not exists habits jsonb check (habits is null or jsonb_typeof(habits) = 'object');

grant update (sex, birth_year, fitness, habits) on public.profiles to authenticated;

-- Exercícios novos (87): variações em máquina, cabo, halter e em casa, com mais glúteos e core.
-- Quem já tem o app recebe na próxima sincronização. Repetir o arquivo não duplica (on conflict).
insert into public.exercises (slug, name, muscle_group, equipment) values
  ('supino-declinado', 'Supino declinado', 'Peito', 'Barra'),
  ('supino-reto-halteres', 'Supino reto com halteres', 'Peito', 'Halteres'),
  ('supino-inclinado-barra', 'Supino inclinado com barra', 'Peito', 'Barra'),
  ('supino-inclinado-maquina', 'Supino inclinado na máquina', 'Peito', 'Máquina'),
  ('voador', 'Voador (peck deck)', 'Peito', 'Máquina'),
  ('crossover-baixo', 'Crossover de baixo para cima', 'Peito', 'Cabo'),
  ('pullover', 'Pullover com halter', 'Peito', 'Halter'),
  ('flexao-inclinada', 'Flexão inclinada (mãos no banco)', 'Peito', 'Peso do corpo'),
  ('flexao-joelhos', 'Flexão com joelhos no chão', 'Peito', 'Peso do corpo'),
  ('flexao-declinada', 'Flexão declinada (pés no banco)', 'Peito', 'Peso do corpo'),
  ('puxada-supinada', 'Puxada supinada', 'Costas', 'Máquina'),
  ('puxada-triangulo', 'Puxada com triângulo', 'Costas', 'Máquina'),
  ('remada-cavalinho', 'Remada cavalinho', 'Costas', 'Barra'),
  ('remada-maquina', 'Remada na máquina', 'Costas', 'Máquina'),
  ('pulldown-braco-reto', 'Pulldown com braço reto', 'Costas', 'Cabo'),
  ('remada-halteres-banco', 'Remada com halteres no banco inclinado', 'Costas', 'Halteres'),
  ('barra-fixa-assistida', 'Barra fixa assistida', 'Costas', 'Máquina'),
  ('remada-invertida', 'Remada invertida', 'Costas', 'Peso do corpo'),
  ('hiperextensao', 'Hiperextensão lombar', 'Costas', 'Peso do corpo'),
  ('super-homem', 'Super-homem no chão', 'Costas', 'Peso do corpo'),
  ('desenvolvimento-maquina', 'Desenvolvimento na máquina', 'Ombros', 'Máquina'),
  ('desenvolvimento-barra', 'Desenvolvimento com barra', 'Ombros', 'Barra'),
  ('desenvolvimento-arnold', 'Desenvolvimento Arnold', 'Ombros', 'Halteres'),
  ('elevacao-lateral-cabo', 'Elevação lateral no cabo', 'Ombros', 'Cabo'),
  ('elevacao-lateral-maquina', 'Elevação lateral na máquina', 'Ombros', 'Máquina'),
  ('crucifixo-inverso', 'Crucifixo inverso', 'Ombros', 'Halteres'),
  ('voador-inverso', 'Voador inverso', 'Ombros', 'Máquina'),
  ('remada-alta', 'Remada alta', 'Ombros', 'Barra'),
  ('flexao-pike', 'Flexão pike', 'Ombros', 'Peso do corpo'),
  ('rosca-alternada', 'Rosca alternada', 'Bíceps', 'Halteres'),
  ('rosca-scott', 'Rosca Scott', 'Bíceps', 'Barra'),
  ('rosca-concentrada', 'Rosca concentrada', 'Bíceps', 'Halter'),
  ('rosca-cabo', 'Rosca no cabo', 'Bíceps', 'Cabo'),
  ('rosca-inclinada', 'Rosca inclinada', 'Bíceps', 'Halteres'),
  ('rosca-inversa', 'Rosca inversa', 'Bíceps', 'Barra'),
  ('rosca-martelo-corda', 'Rosca martelo na corda', 'Bíceps', 'Cabo'),
  ('triceps-barra', 'Tríceps na polia com barra', 'Tríceps', 'Cabo'),
  ('triceps-frances', 'Tríceps francês', 'Tríceps', 'Halter'),
  ('triceps-coice', 'Tríceps coice', 'Tríceps', 'Halter'),
  ('triceps-unilateral-cabo', 'Tríceps unilateral no cabo', 'Tríceps', 'Cabo'),
  ('triceps-maquina', 'Tríceps na máquina', 'Tríceps', 'Máquina'),
  ('supino-fechado', 'Supino fechado', 'Tríceps', 'Barra'),
  ('mergulho-paralelas', 'Mergulho nas paralelas', 'Tríceps', 'Peso do corpo'),
  ('flexao-diamante', 'Flexão diamante', 'Tríceps', 'Peso do corpo'),
  ('agachamento-smith', 'Agachamento no Smith', 'Pernas', 'Máquina'),
  ('agachamento-goblet', 'Agachamento goblet', 'Pernas', 'Halter'),
  ('agachamento-sumo', 'Agachamento sumô', 'Pernas', 'Halter'),
  ('agachamento-hack', 'Agachamento hack', 'Pernas', 'Máquina'),
  ('agachamento-frontal', 'Agachamento frontal', 'Pernas', 'Barra'),
  ('agachamento-sem-peso', 'Agachamento sem peso', 'Pernas', 'Peso do corpo'),
  ('agachamento-parede', 'Agachamento isométrico na parede', 'Pernas', 'Peso do corpo'),
  ('afundo-caminhando', 'Afundo caminhando', 'Pernas', 'Halteres'),
  ('afundo-reverso', 'Afundo para trás', 'Pernas', 'Halteres'),
  ('subida-banco', 'Subida no banco', 'Pernas', 'Halteres'),
  ('cadeira-adutora', 'Cadeira adutora', 'Pernas', 'Máquina'),
  ('stiff-halteres', 'Stiff com halteres', 'Posterior', 'Halteres'),
  ('stiff-unilateral', 'Stiff unilateral', 'Posterior', 'Halter'),
  ('levantamento-terra', 'Levantamento terra', 'Posterior', 'Barra'),
  ('terra-romeno', 'Levantamento terra romeno', 'Posterior', 'Barra'),
  ('cadeira-flexora', 'Cadeira flexora', 'Posterior', 'Máquina'),
  ('flexora-em-pe', 'Flexora em pé', 'Posterior', 'Máquina'),
  ('bom-dia', 'Bom dia (good morning)', 'Posterior', 'Barra'),
  ('elevacao-pelvica-maquina', 'Elevação pélvica na máquina', 'Glúteos', 'Máquina'),
  ('elevacao-pelvica-halter', 'Elevação pélvica com halter', 'Glúteos', 'Halter'),
  ('ponte-gluteo', 'Ponte de glúteo', 'Glúteos', 'Peso do corpo'),
  ('ponte-unilateral', 'Ponte de glúteo unilateral', 'Glúteos', 'Peso do corpo'),
  ('coice-cabo', 'Coice no cabo', 'Glúteos', 'Cabo'),
  ('gluteo-maquina', 'Glúteo na máquina', 'Glúteos', 'Máquina'),
  ('coice-quatro-apoios', 'Coice em quatro apoios', 'Glúteos', 'Peso do corpo'),
  ('abducao-cabo', 'Abdução de quadril no cabo', 'Glúteos', 'Cabo'),
  ('abducao-deitada', 'Abdução deitada de lado', 'Glúteos', 'Peso do corpo'),
  ('afundo-cruzado', 'Afundo cruzado', 'Glúteos', 'Halteres'),
  ('pull-through', 'Pull through no cabo', 'Glúteos', 'Cabo'),
  ('panturrilha-leg-press', 'Panturrilha no leg press', 'Panturrilha', 'Máquina'),
  ('panturrilha-unilateral', 'Panturrilha unilateral em pé', 'Panturrilha', 'Halter'),
  ('panturrilha-sem-peso', 'Panturrilha em pé sem peso', 'Panturrilha', 'Peso do corpo'),
  ('prancha-lateral', 'Prancha lateral', 'Core', 'Peso do corpo'),
  ('abdominal-infra', 'Abdominal infra', 'Core', 'Peso do corpo'),
  ('abdominal-bicicleta', 'Abdominal bicicleta', 'Core', 'Peso do corpo'),
  ('abdominal-polia', 'Abdominal na polia', 'Core', 'Cabo'),
  ('abdominal-maquina', 'Abdominal na máquina', 'Core', 'Máquina'),
  ('elevacao-pernas-barra', 'Elevação de pernas na barra', 'Core', 'Peso do corpo'),
  ('dead-bug', 'Dead bug', 'Core', 'Peso do corpo'),
  ('perdigueiro', 'Perdigueiro (bird dog)', 'Core', 'Peso do corpo'),
  ('giro-russo', 'Giro russo', 'Core', 'Halter'),
  ('escalador', 'Escalador', 'Core', 'Peso do corpo'),
  ('pallof', 'Pallof press', 'Core', 'Cabo')
on conflict (slug) do nothing;

notify pgrst, 'reload schema';

-- ===================== CONFERÊNCIA =====================
-- O resultado desta consulta aparece embaixo do editor. Tudo deve dizer "ok".
-- Se algum item disser "FALTA", copie a linha e me mande.
select item, case when ok then 'ok' else 'FALTA' end as status
from (values
  ('tabela body_measurements', to_regclass('public.body_measurements') is not null),
  ('tabela check_ins', to_regclass('public.check_ins') is not null),
  ('tabela coach_assignments', to_regclass('public.coach_assignments') is not null),
  ('tabela exercises', to_regclass('public.exercises') is not null),
  ('tabela foods', to_regclass('public.foods') is not null),
  ('tabela gym_checkins', to_regclass('public.gym_checkins') is not null),
  ('tabela gym_members', to_regclass('public.gym_members') is not null),
  ('tabela gyms', to_regclass('public.gyms') is not null),
  ('tabela invites', to_regclass('public.invites') is not null),
  ('tabela meal_entries', to_regclass('public.meal_entries') is not null),
  ('tabela meal_plans', to_regclass('public.meal_plans') is not null),
  ('tabela profiles', to_regclass('public.profiles') is not null),
  ('tabela routine_exercises', to_regclass('public.routine_exercises') is not null),
  ('tabela routines', to_regclass('public.routines') is not null),
  ('tabela set_logs', to_regclass('public.set_logs') is not null),
  ('tabela water_logs', to_regclass('public.water_logs') is not null),
  ('tabela workout_sessions', to_regclass('public.workout_sessions') is not null),
  ('RLS ligada em body_measurements', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.body_measurements')), false)),
  ('RLS ligada em check_ins', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.check_ins')), false)),
  ('RLS ligada em coach_assignments', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.coach_assignments')), false)),
  ('RLS ligada em exercises', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.exercises')), false)),
  ('RLS ligada em foods', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.foods')), false)),
  ('RLS ligada em gym_checkins', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.gym_checkins')), false)),
  ('RLS ligada em gym_members', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.gym_members')), false)),
  ('RLS ligada em gyms', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.gyms')), false)),
  ('RLS ligada em invites', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.invites')), false)),
  ('RLS ligada em meal_entries', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.meal_entries')), false)),
  ('RLS ligada em meal_plans', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.meal_plans')), false)),
  ('RLS ligada em profiles', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.profiles')), false)),
  ('RLS ligada em routine_exercises', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.routine_exercises')), false)),
  ('RLS ligada em routines', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.routines')), false)),
  ('RLS ligada em set_logs', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.set_logs')), false)),
  ('RLS ligada em water_logs', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.water_logs')), false)),
  ('RLS ligada em workout_sessions', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.workout_sessions')), false)),
  ('app lê profiles', to_regclass('public.profiles') is not null and has_table_privilege('authenticated', 'public.profiles', 'select')),
  ('app lê exercises', to_regclass('public.exercises') is not null and has_table_privilege('authenticated', 'public.exercises', 'select')),
  ('app lê foods', to_regclass('public.foods') is not null and has_table_privilege('authenticated', 'public.foods', 'select')),
  ('app lê e grava routines', to_regclass('public.routines') is not null and has_table_privilege('authenticated', 'public.routines', 'select, insert, update')),
  ('app lê e grava routine_exercises', to_regclass('public.routine_exercises') is not null and has_table_privilege('authenticated', 'public.routine_exercises', 'select, insert, update')),
  ('app lê e grava workout_sessions', to_regclass('public.workout_sessions') is not null and has_table_privilege('authenticated', 'public.workout_sessions', 'select, insert, update')),
  ('app lê e grava set_logs', to_regclass('public.set_logs') is not null and has_table_privilege('authenticated', 'public.set_logs', 'select, insert, update')),
  ('app lê e grava water_logs', to_regclass('public.water_logs') is not null and has_table_privilege('authenticated', 'public.water_logs', 'select, insert, update')),
  ('app lê e grava check_ins', to_regclass('public.check_ins') is not null and has_table_privilege('authenticated', 'public.check_ins', 'select, insert, update')),
  ('app lê e grava body_measurements', to_regclass('public.body_measurements') is not null and has_table_privilege('authenticated', 'public.body_measurements', 'select, insert, update')),
  ('app lê e grava meal_entries', to_regclass('public.meal_entries') is not null and has_table_privilege('authenticated', 'public.meal_entries', 'select, insert, update')),
  ('função admin_create_gym', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_create_gym')),
  ('função admin_create_invite', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_create_invite')),
  ('função admin_delete_user', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_delete_user')),
  ('função admin_list_gyms', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_list_gyms')),
  ('função admin_list_invites', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_list_invites')),
  ('função admin_list_users', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_list_users')),
  ('função admin_owner_invite', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_owner_invite')),
  ('função admin_revoke_invite', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_revoke_invite')),
  ('função admin_set_disabled', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_set_disabled')),
  ('função admin_update_gym', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_update_gym')),
  ('função admin_update_gym_plan', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_update_gym_plan')),
  ('função check_invite', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'check_invite')),
  ('função coach_claim_student', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'coach_claim_student')),
  ('função coach_release_student', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'coach_release_student')),
  ('função coach_send_meal_plan', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'coach_send_meal_plan')),
  ('função coach_send_routine', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'coach_send_routine')),
  ('função coach_student_workouts', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'coach_student_workouts')),
  ('função coach_students', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'coach_students')),
  ('função delete_my_account', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'delete_my_account')),
  ('função dismiss_meal_plan', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'dismiss_meal_plan')),
  ('função enforce_invite', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'enforce_invite')),
  ('função gym_checkin', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_checkin')),
  ('função gym_coaches', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_coaches')),
  ('função gym_create_invite', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_create_invite')),
  ('função gym_has_seat', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_has_seat')),
  ('função gym_invite_ok', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_invite_ok')),
  ('função gym_invites_list', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_invites_list')),
  ('função gym_members_list', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_members_list')),
  ('função gym_overview', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_overview')),
  ('função gym_remove_member', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_remove_member')),
  ('função gym_revoke_invite', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_revoke_invite')),
  ('função gym_rotate_code', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_rotate_code')),
  ('função gym_set_brand', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_set_brand')),
  ('função gym_set_role', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_set_role')),
  ('função gym_set_sharing', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_set_sharing')),
  ('função gym_today', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_today')),
  ('função gym_update_brand', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'gym_update_brand')),
  ('função handle_new_user', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'handle_new_user')),
  ('função is_active', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'is_active')),
  ('função is_admin', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'is_admin')),
  ('função join_gym', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'join_gym')),
  ('função leave_gym', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'leave_gym')),
  ('função my_coach_today', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'my_coach_today')),
  ('função my_gym', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'my_gym')),
  ('função my_gym_info', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'my_gym_info')),
  ('função my_gym_role', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'my_gym_role')),
  ('função my_meal_plans', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'my_meal_plans')),
  ('função new_code', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'new_code')),
  ('função palette_color', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'palette_color')),
  ('função profile_set_card', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'profile_set_card')),
  ('função sync_lww', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'sync_lww')),
  ('função sync_seq_stamp', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'sync_seq_stamp')),
  ('gatilho enforce_invite no cadastro', exists (select 1 from pg_trigger where tgrelid = 'auth.users'::regclass and tgname = 'enforce_invite')),
  ('gatilho handle_new_user no cadastro', exists (select 1 from pg_trigger where tgrelid = 'auth.users'::regclass and tgname = 'handle_new_user')),
  ('registros de refeição aceitam ml', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'meal_entries' and column_name = 'unit')),
  ('alimentos da tabela TACO carregados', to_regclass('public.foods') is not null and (select count(*) from public.foods) > 0)
) as conferencia(item, ok)
order by ok, item;

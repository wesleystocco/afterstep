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

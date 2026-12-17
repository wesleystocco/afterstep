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

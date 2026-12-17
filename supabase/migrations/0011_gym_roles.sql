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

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

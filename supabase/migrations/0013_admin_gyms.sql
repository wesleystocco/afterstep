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

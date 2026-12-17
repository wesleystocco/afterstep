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

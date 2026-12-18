-- 0014: "Sobre você" no perfil (sexo, ano de nascimento, condicionamento e hábitos) e exercícios novos.
-- Hábitos (fumo e álcool) são dado de saúde: o app só envia com a permissão Dados de saúde ligada.
-- Nenhuma função de academia, professor ou admin devolve estas colunas.

alter table public.profiles
  add column if not exists sex text check (sex in ('feminino', 'masculino')),
  add column if not exists birth_year int check (birth_year between 1920 and 2014),
  add column if not exists fitness text check (fitness in ('baixo', 'medio', 'alto')),
  add column if not exists habits jsonb check (habits is null or jsonb_typeof(habits) = 'object');

grant update (sex, birth_year, fitness, habits) on public.profiles to authenticated;

notify pgrst, 'reload schema';

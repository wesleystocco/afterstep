-- AFTERSTEP: acesso explícito do app às tabelas que vieram da 0001 e da 0002.
-- O Supabase costuma dar esse acesso sozinho a toda tabela nova; aqui ele fica escrito,
-- para não depender da configuração do projeto. A RLS continua limitando cada pessoa às próprias linhas.
-- Pode ser executado mais de uma vez sem erro.

grant select, insert, update on public.routines, public.routine_exercises, public.workout_sessions, public.set_logs, public.water_logs
  to authenticated;
grant select on public.profiles, public.exercises to authenticated;
notify pgrst, 'reload schema';

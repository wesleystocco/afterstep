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

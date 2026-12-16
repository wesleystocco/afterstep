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

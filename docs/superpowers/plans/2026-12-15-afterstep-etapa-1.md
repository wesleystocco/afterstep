# AFTERSTEP Etapa 1 — Contas, treino e offline: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar no GitHub Pages um app web instalável onde convidados criam conta, montam fichas, treinam (inclusive offline), recebem sugestões de carga por regras e sincronizam com o Supabase, com painel de administrador.

**Architecture:** SPA React que lê e grava só no IndexedDB (Dexie); um motor de sincronização envia linhas marcadas como pendentes e baixa o que mudou por `server_seq`. Supabase fornece login, Postgres, RLS e funções de administrador. Regras do Coach são funções puras testadas.

**Tech Stack:** React, TypeScript, Vite, react-router-dom (HashRouter), Dexie + dexie-react-hooks, @supabase/supabase-js, vite-plugin-pwa, Vitest + Testing Library + fake-indexeddb, @fontsource-variable (Space Grotesk, Inter).

**Spec:** `docs/superpowers/specs/2026-12-15-afterstep-web-beta-design.md` (completo: Claude Doc "AFTERSTEP — Desenho do app web com contas (beta)"). Telas: `docs/design/*.dc.html`.

## Global Constraints

- Idioma único pt-BR; unidades kg, cm, L, g, kcal; números com vírgula decimal e milhar com ponto (`Intl.NumberFormat('pt-BR')`).
- Roteamento por `HashRouter`; `vite.config.ts` com `base: '/afterstep/'`.
- Variáveis públicas `VITE_SUPABASE_URL=https://eaohpslorhfwujeupwxw.supabase.co` e `VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_zz3yG_FfKrtXVsEkWMsXBg_W9sFyymx` em `.env` (commitado; a chave publishable é pública por desenho). Chave `service_role`/secret e senha do banco **nunca** entram no repositório.
- Repositório público `wesleystocco/afterstep`; branch `main`; publicação por GitHub Actions → Pages.
- Fontes self-hosted via `@fontsource-variable/space-grotesk` e `@fontsource-variable/inter` (títulos/números: Space Grotesk; texto: Inter).
- Paleta: Void Black `#090A0C`, Graphite `#15171B`, Steel `#24272D`, Chalk `#F3F4F5`, texto secundário `#A5A9B0`, desabilitado `#6B6F77`, Acid Lime `#B7F34D`, Electric Violet `#9B7BFF` (claro `#C3B0FF`), Coral `#F05F71` (alerta). Tema escuro único.
- Senha mínima de 8 caracteres. Consentimento: tudo o que é opcional começa **desligado**; "Dados de treino" é necessário.
- Conflito de edição: vale o `updated_at` mais recente. Exclusão é marca (`deleted_at`), nunca apagar linha pelo cliente.
- Administrador nunca lê conteúdo de treino de ninguém; vê só e-mail, datas, contagens.
- Sair da conta só apaga os dados locais depois de enviar a fila, ou com confirmação explícita se houver pendências e não houver internet.
- Faixa de repetições por objetivo: hipertrofia 8–10, força 4–6, condicionamento 12–15, saúde 10–12. Incremento de carga do Coach: 2,5 kg (provisório). Coach só aparece com histórico do exercício; sem histórico, sem sugestão.
- Descanso padrão 90 s.

## Review Focus

1. Dois aparelhos editam a mesma linha offline: a edição com `updated_at` mais antigo nunca sobrescreve a mais nova (Tasks 2 e 4).
2. A pessoa edita uma linha enquanto o envio dela está em andamento: a linha não pode ser marcada como enviada (Task 4).
3. Sair da conta com itens pendentes e sem internet: aviso e confirmação, nada some em silêncio (Task 5).
4. Recarregar a página ou fechar o app no meio do treino: o treino ativo e as séries feitas continuam lá (Task 10).
5. Entradas numéricas estranhas na série: `62,5` com vírgula, campo vazio, `0` repetições, carga negativa (Task 10).

---

## Mapa de arquivos

```
.env  .gitignore  index.html  package.json  tsconfig.json  vite.config.ts  pwa-assets.config.ts
.github/workflows/deploy.yml
supabase/migrations/0001_init.sql
tests/rls/rls.test.ts   (rodado só com `npm run test:rls`)
src/main.tsx  src/App.tsx  src/routes.tsx  src/test-setup.ts
src/styles/{tokens.css,global.css}
src/ui/{FloatingNav,GlassCard,Button,Toggle,Stepper,Screen}.tsx (+ .css)
src/lib/{format.ts,supabase.ts,online.ts}
src/db/{types.ts,local.ts,repo.ts}
src/sync/{engine.ts,remote.ts,autosync.ts}
src/auth/{AuthProvider.tsx,auth.ts,screens/Login.tsx,screens/Signup.tsx}
src/profile/{profile.ts,Consent.tsx,Onboarding.tsx}
src/coach/{rules.ts,templates.ts}
src/exercises/{library.ts,ExercisePicker.tsx}
src/train/{routines.ts,Train.tsx,Ficha.tsx,FichaEdit.tsx}
src/session/{session.ts,summary.ts,SessionScreen.tsx,Finish.tsx,SummaryScreen.tsx}
src/home/{Home.tsx,today.ts}
src/profile/{ProfileScreen.tsx}
src/admin/{admin.ts,AdminPanel.tsx}
```
Cada módulo `.ts` tem seu `.test.ts` ao lado.

---

### Task 1: Estrutura do projeto, design tokens, casca e publicação

**Files:**
- Create: arquivos da raiz e `src/main.tsx`, `src/App.tsx`, `src/routes.tsx`, `src/styles/*`, `src/ui/FloatingNav.tsx`, `src/ui/Screen.tsx`, `.github/workflows/deploy.yml`
- Test: `src/ui/FloatingNav.test.tsx`

**Interfaces:**
- Produces: `FloatingNav` (`props: { items: NavItem[] }`, `NavItem = { to: string; label: string; icon: ReactNode }`), `Screen` (`props: { title?: string; children }`, centraliza em 430 px), CSS variables `--void --graphite --steel --chalk --muted --lime --violet --coral` em `tokens.css`, `routes.tsx` exportando `routes: RouteObject[]` (placeholders nesta task).

- [ ] **Step 1:** Criar `package.json` (scripts `dev`, `build` = `tsc -b && vite build`, `preview`, `test` = `vitest run`, `test:rls` = `vitest run --config vitest.rls.config.ts`), instalar dependências listadas em Tech Stack, `.gitignore` (`node_modules`, `dist`, `.env.local`, `.env.test.local`), `tsconfig.json` estrito, `vite.config.ts` (react plugin, `base: '/afterstep/'`, bloco `test` com `environment: 'jsdom'`, `setupFiles: ['src/test-setup.ts']`, `exclude: ['tests/rls/**']`). `src/test-setup.ts` importa `@testing-library/jest-dom/vitest` e `fake-indexeddb/auto`.
- [ ] **Step 2:** Escrever teste `FloatingNav.test.tsx`: renderiza 3 itens (Home, Treino, Perfil) dentro de `MemoryRouter`; o item da rota atual tem `aria-current="page"`; cada item é `<a>` com texto acessível do `label`.
- [ ] **Step 3:** Rodar `npx vitest run src/ui` → FAIL (módulo inexistente).
- [ ] **Step 4:** Implementar `FloatingNav` como pílula flutuante (margem 8, botões de 48 px, vidro escuro: fundo `rgba(21,23,27,.8)` com `backdrop-filter: blur(16px)`, item ativo com `--lime`) conforme `docs/design/Main.dc.html`; `Screen` limita a 430 px e centraliza; `App.tsx` usa `HashRouter` + `routes`; `main.tsx` importa as fontes e `tokens.css`/`global.css`.
- [ ] **Step 5:** Rodar `npx vitest run` → PASS; `npm run build` → sem erro; `npm run dev` e abrir `http://localhost:5173/afterstep/` → casca escura com navegação.
- [ ] **Step 6:** Criar `deploy.yml` (on push `main`; jobs: checkout, setup-node 22, `npm ci`, `npm test`, `npm run build`, `actions/upload-pages-artifact` de `dist`, `actions/deploy-pages`; `permissions: pages: write, id-token: write, contents: read`). Habilitar Pages: `gh api -X POST repos/wesleystocco/afterstep/pages -f build_type=workflow`.
- [ ] **Step 7:** Commit, `git push`; esperar o workflow (`gh run watch`) → verde; abrir `https://wesleystocco.github.io/afterstep/` → mostra a casca.

```bash
git add -A && git commit -m "Estrutura do app, tokens visuais, navegacao e deploy no Pages"
```

---

### Task 2: Banco no Supabase (esquema, RLS, convites, funções de administrador)

**Files:**
- Create: `supabase/migrations/0001_init.sql`, `tests/rls/rls.test.ts`, `vitest.rls.config.ts`, `src/lib/supabase.ts`
- Test: `tests/rls/rls.test.ts`

**Interfaces:**
- Produces (SQL):
  - Tabelas: `profiles(id uuid pk → auth.users on delete cascade, role text default 'user' check in ('user','admin'), disabled bool default false, display_name text, goal text null, days_per_week smallint default 3, consent jsonb null, invite_code text, created_at, last_seen_at, last_sync_at)`; `invites(code text pk, max_uses int, uses int default 0, revoked bool default false, created_at)`; `exercises(id uuid pk, slug text unique, name, muscle_group, equipment, updated_at, deleted_at, server_seq)`; `routines(id, user_id, name, day_of_week smallint null check 0..6, origin text check in ('regras','manual'), position int, updated_at, deleted_at, server_seq)`; `routine_exercises(id, user_id, routine_id → routines, exercise_id → exercises, position int, sets smallint, reps_min smallint, reps_max smallint, rest_seconds smallint, updated_at, deleted_at, server_seq)`; `workout_sessions(id, user_id, routine_id null → routines, routine_name text, status text check in ('active','finished','discarded'), started_at, ended_at null, rating smallint null check 1..5, updated_at, deleted_at, server_seq)`; `set_logs(id, user_id, session_id → workout_sessions, exercise_id → exercises, set_index smallint, load_kg numeric(6,2), reps smallint, rir smallint null check 0..4, done_at, updated_at, deleted_at, server_seq)`. Tabelas de dados têm `user_id uuid not null default auth.uid() → auth.users on delete cascade`.
  - Funções: `is_admin() boolean`, `is_active() boolean` (security definer, leem `profiles` de `auth.uid()`); `check_invite(p_code text) returns boolean` (executável por `anon`); `delete_my_account()`; `admin_list_users() returns table(id, email, created_at, last_sign_in_at, last_sync_at, disabled, role, sessions_count, invite_code)`; `admin_set_disabled(p_user uuid, p_disabled boolean)` (também grava `auth.users.banned_until`); `admin_delete_user(p_user uuid)`; `admin_create_invite(p_max_uses int) returns text`; `admin_revoke_invite(p_code text)`. Todas as `admin_*` levantam exceção se `not is_admin()`; `admin_delete_user` recusa excluir a si mesmo.
  - Triggers: `a_lww` BEFORE UPDATE em toda tabela sincronizada (se `new.updated_at < old.updated_at` retorna `old`); `b_seq` BEFORE INSERT OR UPDATE (`new.server_seq := nextval('sync_seq')`); `enforce_invite` BEFORE INSERT em `auth.users` (normaliza `upper(trim(raw_user_meta_data->>'invite_code'))`; `update invites set uses = uses+1 where code=… and not revoked and uses < max_uses`; se nenhuma linha, `raise exception 'invite_invalid'`); `handle_new_user` AFTER INSERT em `auth.users` cria `profiles` com `invite_code`.
  - RLS ligada em todas as tabelas. Dados: `using/with check (user_id = auth.uid() and is_active())`. `profiles`: select e update só do próprio id; `revoke update on profiles from authenticated` e `grant update (display_name, goal, days_per_week, consent, last_seen_at, last_sync_at)`. `exercises`: select para `authenticated`; insert/update só `is_admin()`. `invites`: sem acesso direto (só RPC).
  - Seed de `exercises` (slug → nome, grupo): `supino-reto` Supino reto, `remada-curvada` Remada curvada, `desenvolvimento` Desenvolvimento, `puxada-frontal` Puxada frontal, `triceps-corda` Tríceps corda, `elevacao-lateral` Elevação lateral, `rosca-direta` Rosca direta, `triceps-testa` Tríceps testa, `face-pull` Face pull, `agachamento-livre` Agachamento livre, `leg-press` Leg press, `stiff` Stiff, `cadeira-extensora` Cadeira extensora, `mesa-flexora` Mesa flexora, `panturrilha-em-pe` Panturrilha em pé, mais ao menos 15 outros comuns (supino inclinado, crucifixo, remada baixa, barra fixa, flexão, abdominal, prancha, afundo, elevação pélvica, etc.). UUIDs gerados por `gen_random_uuid()`; o app identifica por `slug`.
- Produces (TS): `supabase: SupabaseClient` em `src/lib/supabase.ts` (`createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true } })`).

- [ ] **Step 1:** Escrever `tests/rls/rls.test.ts` (Vitest, ambiente `node`, lê `TEST_INVITE_CODE` de `.env.test.local`, pula tudo com mensagem clara se ausente). Cria dois usuários A e B por `signUp` com `options.data.invite_code`; `afterAll` chama `delete_my_account` em cada um. Casos, cada um com asserção exata:
  - `signUp` com convite inválido falha; `check_invite('NAO-EXISTE')` retorna `false`.
  - A insere uma `routines`; B faz `select` e recebe `[]`; B faz `update` da linha de A e recebe 0 linhas afetadas; B insere com `user_id` de A e recebe erro de RLS.
  - A tenta `update profiles set role='admin'` e recebe erro de permissão.
  - A chama `admin_list_users` e recebe erro; A chama `admin_create_invite` e recebe erro.
  - LWW: A faz `upsert` de uma rotina com `updated_at` de 2026-01-02, depois `upsert` do mesmo `id` com `name` diferente e `updated_at` de 2026-01-01; o nome guardado continua o primeiro. `server_seq` do segundo upsert é maior que o do primeiro.
  - Idempotência: o mesmo `upsert` duas vezes deixa uma única linha.
  - `exercises`: A lê ao menos 30 linhas e não consegue inserir.
  - `delete_my_account` remove o usuário (login seguinte falha).
- [ ] **Step 2:** Escrever `0001_init.sql` completo conforme Interfaces. Não inserir nenhum convite nem administrador no arquivo.
- [ ] **Step 3 (checkpoint com o dono):** o dono cola `0001_init.sql` no SQL Editor do Supabase e executa (o editor avisa sobre tabelas novas com RLS: confirmar). Depois, no SQL Editor: `insert into invites(code,max_uses) values ('<CODIGO-ESCOLHIDO-PELO-DONO>', 50);`. No painel, Authentication → Sign In / Providers → Email: **Confirm email OFF**; em Password, mínimo 8 caracteres. O dono cria `.env.test.local` com `TEST_INVITE_CODE=<o código>`.
- [ ] **Step 4:** Rodar `npm run test:rls` → todos PASS. Se algum falhar, corrigir o SQL e pedir ao dono para reexecutar só a parte alterada (criar `0002_fix.sql` em vez de editar a 0001 já aplicada).
- [ ] **Step 5:** Commit.

```bash
git add -A && git commit -m "Esquema do banco, RLS, convites, funcoes de administrador e testes de isolamento"
```

---

### Task 3: Banco local (Dexie) e repositório

**Files:**
- Create: `src/db/types.ts`, `src/db/local.ts`, `src/db/repo.ts`, `src/lib/format.ts`
- Test: `src/db/repo.test.ts`, `src/lib/format.test.ts`

**Interfaces:**
- Produces:
  - `types.ts`: `type SyncTable = 'routines' | 'routine_exercises' | 'workout_sessions' | 'set_logs'`; `const SYNC_TABLES: SyncTable[]` nessa ordem (dependência pai → filho); `type Goal = 'hipertrofia' | 'forca' | 'condicionamento' | 'saude'`; `interface SyncRow { id: string; user_id: string; updated_at: string; deleted_at: string | null; server_seq: number | null; dirty: 0 | 1 }`; interfaces `Routine`, `RoutineExercise`, `WorkoutSession`, `SetLog`, `Exercise` com as colunas da Task 2 (`SetLog.rir: number | null`); `interface Profile { id: string; display_name: string | null; goal: Goal | null; days_per_week: number; consent: Consent | null; dirty: 0 | 1; updated_at: string }`; `interface Consent { accepted_at: string; terms_version: string; optional: { body: boolean; nutrition: boolean; photos: boolean; learning: boolean } }`.
  - `local.ts`: `db` (Dexie `'afterstep'`, versão 1, stores: `routines: 'id, dirty, day_of_week, deleted_at'`, `routine_exercises: 'id, routine_id, dirty'`, `workout_sessions: 'id, status, started_at, dirty'`, `set_logs: 'id, session_id, exercise_id, dirty'`, `exercises: 'id, &slug'`, `profile: 'id'`, `meta: 'key'`); `newId(): string` (`crypto.randomUUID()`); `nowIso(): string`; `getMeta<T>(key): Promise<T | undefined>`, `setMeta(key, value): Promise<void>`; `resetLocalData(): Promise<void>` (limpa todas as tabelas).
  - `repo.ts`: `saveRow<T extends SyncRow>(table: SyncTable, row: Omit<T, 'user_id' | 'updated_at' | 'dirty' | 'server_seq' | 'deleted_at'> & Partial<Pick<T, 'deleted_at'>>): Promise<T>` (preenche `user_id` de `meta.user_id`, `updated_at = nowIso()`, `dirty = 1`, mantém `server_seq` existente; lança erro se não houver `meta.user_id`); `softDelete(table: SyncTable, id: string): Promise<void>` (`deleted_at = updated_at = nowIso()`, `dirty = 1`); `pendingCount(): Promise<number>` (soma de linhas com `dirty = 1` nas 4 tabelas mais o perfil); `onLocalWrite(cb: () => void): () => void` (inscrição; `saveRow`, `softDelete` e `saveProfile` chamam todos os `cb` depois de gravar; devolve a função que cancela).
  - `format.ts`: `parseLoad(input: string): number | null`; `formatKg(n: number): string` (`62.5 → "62,5 kg"`, `65 → "65 kg"`); `formatVolume(n: number): string` (`8420 → "8.420 kg"`); `formatDuration(seconds: number): string` (`1934 → "32:14"`).

- [ ] **Step 1:** Testes em `repo.test.ts`: (a) `saveRow('routines', …)` devolve linha com `dirty === 1`, `user_id` do meta e `updated_at` ISO; (b) chamar de novo com o mesmo `id` mantém `server_seq` e atualiza `updated_at` para valor maior ou igual; (c) `softDelete` deixa `deleted_at` igual a `updated_at` e `dirty === 1`; (d) `pendingCount()` conta 2 depois de duas gravações em tabelas diferentes; (e) `saveRow` sem `meta.user_id` rejeita. Em `format.test.ts`: `parseLoad('62,5') === 62.5`, `parseLoad('62.5') === 62.5`, `parseLoad('') === null`, `parseLoad('-5') === null`, `parseLoad('abc') === null`, `parseLoad('0') === 0`; as três funções de formatação com os exemplos acima.
- [ ] **Step 2:** `npx vitest run src/db src/lib` → FAIL.
- [ ] **Step 3:** Implementar os módulos conforme Interfaces. `beforeEach` dos testes chama `resetLocalData()` e define `meta.user_id = 'u1'`.
- [ ] **Step 4:** `npx vitest run src/db src/lib` → PASS. Commit.

```bash
git add -A && git commit -m "Banco local, repositorio e formatacao pt-BR"
```

---

### Task 4: Motor de sincronização

**Files:**
- Create: `src/sync/engine.ts`, `src/sync/remote.ts`, `src/sync/autosync.ts`, `src/lib/online.ts`
- Test: `src/sync/engine.test.ts`

**Interfaces:**
- Consumes: `db`, `SYNC_TABLES`, `getMeta`, `setMeta` (Task 3); `supabase` (Task 2).
- Produces:
  - `interface Remote { push(table: SyncTable, rows: Array<Record<string, unknown>>): Promise<void>; pull(table: SyncTable, afterSeq: number, limit: number): Promise<Array<Record<string, unknown>>>; pullExercises(afterSeq: number, limit: number): Promise<Exercise[]>; pushProfile(patch: Partial<Profile>): Promise<void>; pullProfile(): Promise<Partial<Profile> | null> }`.
  - `createSupabaseRemote(client: SupabaseClient): Remote` — `push` faz `upsert(rows, { onConflict: 'id' })` sem a coluna `dirty`; `pull` faz `select * where server_seq > afterSeq order by server_seq asc limit`; `pushProfile` faz `update(...).eq('id', uid)`.
  - `type SyncResult = { pushed: number; pulled: number; error?: string }`; `syncOnce(remote: Remote): Promise<SyncResult>` — chamadas simultâneas devolvem a mesma promessa em andamento. Ordem: perfil sujo, exercícios, depois `SYNC_TABLES` na ordem: **push** das linhas `dirty = 1` em lotes de 200, **pull** em laços de 500 até vir menos que 500. Cursor por tabela em `meta` (`cursor:<tabela>`).
  - Regras: após push, `dirty` volta a 0 **somente** se `updated_at` da linha local ainda é igual ao enviado (`db.table.where('id').equals(id).modify` com checagem). Pull aplica a linha remota se a local não existe, ou `dirty === 0`, ou `remote.updated_at >= local.updated_at`; caso contrário mantém a local. Linhas puxadas entram com `dirty = 0`. Cursor avança para o maior `server_seq` visto. Falha de rede: retorna `{ error }` sem alterar `dirty` nem cursor da tabela em andamento. Sucesso grava `meta.last_sync_at` e chama `pushProfile({ last_sync_at })`.
  - `online.ts`: `useOnline(): boolean` (eventos `online`/`offline`).
  - `autosync.ts`: `startAutoSync(remote: Remote, onState: (s: { syncing: boolean; pending: number; error?: string }) => void): () => void` — dispara `syncOnce` ao iniciar, no evento `online`, em `visibilitychange` para visível, e 2 s depois de qualquer gravação (via `onLocalWrite` de `repo.ts`, Task 3); devolve função de parada.

- [ ] **Step 1:** Escrever `engine.test.ts` com um `FakeRemote` em memória (guarda linhas por tabela, atribui `server_seq` crescente a cada push, aplica LWW por `updated_at`, permite `failNext()`), e os testes:
  - empurra linhas sujas na ordem pai → filho e limpa `dirty`; segundo `syncOnce` empurra 0.
  - reenvio idempotente: `failNext()` depois do push e antes da resposta simulada (rejeitar após gravar) → próximo `syncOnce` reenvia e o remoto continua com 1 linha.
  - **editar durante o envio:** o `FakeRemote.push` pausa; o teste chama `saveRow` na mesma linha; ao liberar, a linha continua `dirty === 1`.
  - pull aplica linhas novas e avança o cursor; segundo pull busca só `server_seq` maior.
  - **conflito:** local sujo com `updated_at` 10:00 e remoto com 09:00 → local mantida; remoto com 11:00 e local limpa → remoto aplicada; remoto 11:00 e local suja 10:00 → remoto aplicada.
  - tombstone remoto (`deleted_at` preenchido) é gravado localmente.
  - erro de rede: `{ error }` definido, `dirty` intacto, cursor intacto.
  - duas chamadas simultâneas disparam um único push.
- [ ] **Step 2:** `npx vitest run src/sync` → FAIL.
- [ ] **Step 3:** Implementar `engine.ts`, `remote.ts`, `online.ts`, `autosync.ts` conforme Interfaces.
- [ ] **Step 4:** `npx vitest run src/sync` → PASS. Commit.

```bash
git add -A && git commit -m "Motor de sincronizacao com fila local, cursor por server_seq e conflito pela edicao mais recente"
```

---

### Task 5: Autenticação, convite e saída segura

**Files:**
- Create: `src/auth/auth.ts`, `src/auth/AuthProvider.tsx`, `src/auth/screens/Login.tsx`, `src/auth/screens/Signup.tsx`
- Modify: `src/routes.tsx` (rotas `/entrar`, `/cadastro`; todas as outras atrás de `RequireAuth`)
- Test: `src/auth/auth.test.ts`

**Interfaces:**
- Consumes: `supabase`; `pendingCount`, `resetLocalData`, `setMeta` (Task 3); `syncOnce` (Task 4).
- Produces:
  - `signUpWithInvite(email: string, password: string, code: string): Promise<{ ok: true } | { ok: false; reason: 'invalid_invite' | 'weak_password' | 'email_taken' | 'offline' | 'unknown' }>` — valida `password.length >= 8` antes de qualquer chamada, depois `rpc('check_invite')` (falso → `invalid_invite`), depois `auth.signUp({ email, password, options: { data: { invite_code: code } } })`.
  - `signIn(email, password): Promise<{ ok: true } | { ok: false; reason: 'invalid' | 'disabled' | 'offline' | 'unknown' }>`.
  - `checkSignOut(): Promise<{ pending: number; online: boolean }>`; `signOut(opts: { force: boolean }): Promise<'done' | 'needs_confirmation'>` — se há pendências: tenta `syncOnce`; se ainda restam e `!opts.force`, devolve `'needs_confirmation'` sem sair; caso contrário `supabase.auth.signOut()`, `resetLocalData()`, `'done'`.
  - `AuthProvider` + `useAuth(): { status: 'loading' | 'signedOut' | 'signedIn'; userId: string | null; email: string | null; isAdmin: boolean; offlineSession: boolean }`. Ao entrar grava `meta.user_id`, `meta.email`. Sem sessão do Supabase **e** `navigator.onLine === false` **e** `meta.user_id` existente → `signedIn` com `offlineSession: true`. `isAdmin` vem de `profiles.role` (e do cache em `meta.role` quando offline). Se `profiles.disabled` for true ao sincronizar → `signOut({ force: true })` e mensagem "Conta desativada".
  - `RequireAuth` (redireciona para `/entrar`), `RequireAdmin` (redireciona para `/`).

- [ ] **Step 1:** Testes (`supabase` mockado com `vi.mock('../lib/supabase')`): senha com 7 caracteres → `weak_password` sem chamar a rede; `check_invite` falso → `invalid_invite` sem chamar `signUp`; `signUp` com erro "User already registered" → `email_taken`; `signOut({force:false})` com 2 itens pendentes e `syncOnce` falhando → `'needs_confirmation'` e `resetLocalData` **não** chamado e `auth.signOut` **não** chamado; o mesmo com `force: true` → `'done'`, ambos chamados; sem pendências → `'done'` direto.
- [ ] **Step 2:** `npx vitest run src/auth` → FAIL. Implementar `auth.ts`. → PASS.
- [ ] **Step 3:** Implementar `AuthProvider`, `Login`, `Signup` (campos e-mail, senha, código de convite; mensagens em pt-BR: "Convite inválido ou já usado", "A senha precisa ter ao menos 8 caracteres", "Este e-mail já tem conta", "Sem internet: criar conta e entrar pela primeira vez precisam de conexão"). Visual conforme `docs/design/Onboarding.dc.html` (cartão de vidro, botão Acid Lime).
- [ ] **Step 4:** Verificação manual (`npm run dev`): com o código de convite do dono, criar conta → cai na rota de consentimento (placeholder); recarregar → continua logado; DevTools → Network → Offline → recarregar → continua logado.
- [ ] **Step 5:** Commit.

```bash
git add -A && git commit -m "Login, cadastro com convite e saida segura da conta"
```

---

### Task 6: Consentimento, perfil e onboarding

**Files:**
- Create: `src/profile/profile.ts`, `src/profile/Consent.tsx`, `src/profile/Onboarding.tsx`, `src/ui/Toggle.tsx`, `src/coach/templates.ts`
- Modify: `src/routes.tsx` (`/consentimento`, `/bem-vindo`), `RequireAuth` (redireciona para o próximo passo pendente)
- Test: `src/profile/profile.test.ts`, `src/coach/templates.test.ts`

**Interfaces:**
- Consumes: `db`, `saveRow`, `newId`, `nowIso` (Task 3); `Goal`, `Consent` (Task 3).
- Produces:
  - `defaultConsent(): Consent` → `{ accepted_at: nowIso(), terms_version: '2026-12-beta', optional: { body: false, nutrition: false, photos: false, learning: false } }`.
  - `getProfile(): Promise<Profile | undefined>`; `saveProfile(patch: Partial<Pick<Profile, 'display_name' | 'goal' | 'days_per_week' | 'consent'>>): Promise<Profile>` (grava em `db.profile`, `dirty = 1`).
  - `nextOnboardingStep(p: Profile | undefined): 'consent' | 'goal' | 'done'` — sem `consent` → `'consent'`; sem `goal` → `'goal'`; senão `'done'`.
  - `repRangeFor(goal: Goal): { min: number; max: number }` (valores das Global Constraints).
  - `templatesFor(goal: Goal): TemplateRoutine[]` com `TemplateRoutine = { name: string; dayOfWeek: number | null; exercises: Array<{ slug: string; sets: number; repsMin: number; repsMax: number; restSeconds: number }> }`; três fichas: **Upper A** (dia 2 = terça; supino-reto 4, remada-curvada 4, desenvolvimento 3, puxada-frontal 4, triceps-corda 3 séries), **Lower A** (dia 3 = quarta; agachamento-livre, leg-press, stiff, cadeira-extensora, mesa-flexora, panturrilha-em-pe, 3–4 séries), **Upper B** (dia 5 = sexta; desenvolvimento, elevacao-lateral, rosca-direta, triceps-testa, face-pull, 3 séries). `repsMin/repsMax` vêm de `repRangeFor(goal)`; `restSeconds` = 90 (60 para isoladores: elevacao-lateral, rosca-direta, triceps-corda, triceps-testa, face-pull).
  - `seedTemplateRoutines(goal: Goal): Promise<void>` — para cada ficha cria `routines` (`origin: 'regras'`) e `routine_exercises` resolvendo `slug → exercise.id` em `db.exercises`; ignora slug ausente sem quebrar; não cria nada se já existe alguma `routines` não excluída.

- [ ] **Step 1:** Testes: `defaultConsent().optional` tem os quatro valores `false`; `nextOnboardingStep` nos três casos; `repRangeFor('hipertrofia')` é `{min:8,max:10}`, `'forca'` `{4,6}`, `'condicionamento'` `{12,15}`, `'saude'` `{10,12}`; `templatesFor('hipertrofia')[0]` é Upper A com 5 exercícios somando 18 séries; `seedTemplateRoutines` com exercícios semeados em `db.exercises` cria 3 `routines` e as `routine_exercises` correspondentes, e uma segunda chamada não duplica; com `db.exercises` vazio não lança.
- [ ] **Step 2:** `npx vitest run src/profile src/coach` → FAIL. Implementar. → PASS.
- [ ] **Step 3:** `Consent.tsx` conforme `docs/design/Consent.dc.html`: "Dados de treino" fixo como Necessário; Medidas corporais, Nutrição, Fotos de progresso e Aprendizado do app como `Toggle` desligados; texto de **aviso de beta** acima do botão ("Versão de teste. Os dados de saúde que você registrar ficam no seu aparelho e na nuvem do projeto. Convidamos só pessoas conhecidas. Você pode excluir sua conta quando quiser.") e links "Termos" e "Política de Privacidade" para páginas curtas `/termos` e `/privacidade-politica` com texto provisório marcado "pendente de revisão jurídica". `Onboarding.tsx` conforme `docs/design/Onboarding.dc.html` (4 objetivos; ao continuar: `saveProfile({ goal })`, `seedTemplateRoutines(goal)`, navegar para `/`).
- [ ] **Step 4:** Antes de semear, o app precisa dos exercícios locais: `Onboarding` chama `syncOnce` e espera até `db.exercises.count() > 0` (ou mostra "Sem internet: conecte para o primeiro acesso"). Verificação manual: conta nova → consentimento → objetivo → HOME com 3 fichas em TRAIN.
- [ ] **Step 5:** Commit.

```bash
git add -A && git commit -m "Consentimento com aviso de beta, onboarding por objetivo e fichas iniciais por regras"
```

---

### Task 7: Biblioteca de exercícios e seletor

**Files:**
- Create: `src/exercises/library.ts`, `src/exercises/ExercisePicker.tsx`
- Test: `src/exercises/library.test.ts`

**Interfaces:**
- Consumes: `db.exercises` (cache preenchido pelo `syncOnce`, Task 4).
- Produces: `searchExercises(all: Exercise[], query: string, group: string | null): Exercise[]` (ignora acentos e caixa; `group = null` = todos; exclui `deleted_at`; ordena por nome pt-BR); `listGroups(all: Exercise[]): string[]`; `ExercisePicker` (`props: { onPick(exercise: Exercise): void; onClose(): void }`) conforme `docs/design/ExercisePicker.dc.html`.

- [ ] **Step 1:** Testes: busca `"supino"` acha "Supino reto" e "Supino inclinado"; `"tríceps"` e `"triceps"` dão o mesmo resultado; filtro por grupo; item com `deleted_at` não aparece; ordem alfabética.
- [ ] **Step 2:** FAIL → implementar → PASS (`npx vitest run src/exercises`).
- [ ] **Step 3:** Implementar `ExercisePicker` (busca, chips de grupo com a última chip parcialmente visível, lista). Commit.

```bash
git add -A && git commit -m "Biblioteca de exercicios e seletor com busca sem acentos"
```

---

### Task 8: Coach por regras (dupla progressão)

**Files:**
- Create: `src/coach/rules.ts`
- Test: `src/coach/rules.test.ts`

**Interfaces:**
- Produces: `interface PerfSet { load: number; reps: number; rir: number | null }`; `interface Target { sets: number; repsMin: number; repsMax: number }`; `interface Suggestion { load: number; reps: number; reason: 'progress' | 'keep' }`; `const INCREMENT_KG = 2.5`; `suggestNext(last: PerfSet[] | null, target: Target): Suggestion | null`; `explain(s: Suggestion, last: PerfSet[]): string` (frase pt-BR para HOME e sessão).
- Regras de `suggestNext`: `last` vazio ou nulo → `null`. `load` = carga da última série de `last`. Se `last.length >= target.sets` e toda série tem `reps >= target.repsMax` e (`rir === null` ou `rir >= 2`) → `{ load: load + INCREMENT_KG, reps: target.repsMin, reason: 'progress' }`. Senão `{ load, reps: clamp(minReps + 1, target.repsMin, target.repsMax), reason: 'keep' }` onde `minReps` é o menor `reps` entre as séries.
- `explain` para `progress`: "Você fez {load} × {reps} com {rir} de sobra. Que tal subir para {nova carga} × {repsMin}?" (omitir "com X de sobra" quando `rir` é nulo); para `keep`: "Mantenha {load} e busque {reps} repetições."

- [ ] **Step 1:** Testes: histórico `[{60,10,2},{60,10,2},{60,10,2},{60,10,3}]` com `Target{4,8,10}` → `{ load: 62.5, reps: 8, reason: 'progress' }`; mesmo histórico com uma série de `rir: 1` → `keep`; com `rir: null` em todas → `progress`; só 3 séries para `target.sets = 4` → `keep`; `[{60,8,1},{60,9,1},{60,8,0},{60,8,0}]` → `{ load: 60, reps: 9, reason: 'keep' }`; `null` e `[]` → `null`; `explain` com `rir` nulo não contém "de sobra".
- [ ] **Step 2:** `npx vitest run src/coach/rules` → FAIL → implementar → PASS. Commit.

```bash
git add -A && git commit -m "Coach por regras: dupla progressao com testes"
```

---

### Task 9: Plano semanal e fichas

**Files:**
- Create: `src/train/routines.ts`, `src/train/Train.tsx`, `src/train/Ficha.tsx`, `src/train/FichaEdit.tsx`
- Modify: `src/routes.tsx` (`/treino`, `/treino/ficha/:id`, `/treino/nova`, `/treino/ficha/:id/editar`)
- Test: `src/train/routines.test.ts`

**Interfaces:**
- Consumes: `saveRow`, `softDelete`, `newId`, `db` (Task 3); `Exercise` (Task 3).
- Produces: `listRoutines(): Promise<Routine[]>` (não excluídas, ordenadas por `position`); `getRoutineWithExercises(id: string): Promise<{ routine: Routine; items: Array<RoutineExercise & { exercise: Exercise }> } | undefined>`; `createRoutine(input: { name: string; dayOfWeek: number | null; items: Array<{ exerciseId: string; sets: number; repsMin: number; repsMax: number; restSeconds: number }> }): Promise<string>` (devolve o id; `origin: 'manual'`); `updateRoutine(id: string, input: same): Promise<void>` (substitui itens: exclui logicamente os antigos e cria os novos); `deleteRoutine(id: string): Promise<void>`; `estimateMinutes(items: Array<{ sets: number; restSeconds: number }>): number` (por série: 45 s de execução + `restSeconds`; arredonda para o múltiplo de 5 min mais próximo; mínimo 5); `totalSets(items): number`.

- [ ] **Step 1:** Testes: `createRoutine` cria 1 `routines` e N `routine_exercises` com `dirty = 1`; `updateRoutine` com 2 itens novos deixa `getRoutineWithExercises` com exatamente 2 itens e os antigos com `deleted_at`; `deleteRoutine` remove da lista; `listRoutines` exclui excluídas; `estimateMinutes([{sets:4,restSeconds:90},{sets:4,restSeconds:90},{sets:3,restSeconds:90},{sets:4,restSeconds:90},{sets:3,restSeconds:60}])` devolve 40 (Σ séries × (45 + descanso) = 2.340 s = 39 min, arredondado ao múltiplo de 5); `estimateMinutes([])` devolve 5; `totalSets` devolve 18 para a lista acima.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Telas conforme `docs/design/Train.dc.html` (faixa Seg–Dom com a ficha do dia; "HOJE" destacado; lista "Minhas fichas" com selo `regras`/`manual`), `Ficha.dc.html` (resumo, lista com `4 × 8 · sugestão 65 kg` usando `suggestNext` sobre a última sessão concluída do exercício; sem histórico mostra só `4 × 8`; texto "Montada por regras…" só para `origin === 'regras'`), `FichaEdit.dc.html` (nome, dia opcional, lista de exercícios com remover, "+ Adicionar exercício" abre `ExercisePicker`, "Salvar ficha"). Validação: nome obrigatório e ao menos 1 exercício; mensagens pt-BR.
- [ ] **Step 4:** Verificação manual: criar ficha "Teste", editar, excluir; recarregar mantém; offline funciona. Commit.

```bash
git add -A && git commit -m "Plano semanal, detalhe e edicao de fichas"
```

---

### Task 10: Sessão de treino, encerrar, descartar e resumo

**Files:**
- Create: `src/session/session.ts`, `src/session/summary.ts`, `src/ui/Stepper.tsx`, `src/session/SessionScreen.tsx`, `src/session/Finish.tsx`, `src/session/SummaryScreen.tsx`
- Modify: `src/routes.tsx` (`/sessao/:id`, `/sessao/:id/encerrar`, `/sessao/:id/resumo`)
- Test: `src/session/session.test.ts`, `src/session/summary.test.ts`

**Interfaces:**
- Consumes: `saveRow`, `softDelete`, `db`, `parseLoad` (Task 3); `getRoutineWithExercises` (Task 9); `suggestNext` (Task 8).
- Produces:
  - `startSession(routineId: string): Promise<string>` — se já existe sessão `active`, devolve o id dela; senão cria `workout_sessions` (`status: 'active'`, `routine_name`, `started_at: nowIso()`).
  - `getActiveSession(): Promise<WorkoutSession | undefined>`.
  - `logSet(input: { sessionId: string; exerciseId: string; setIndex: number; loadText: string; repsText: string; rir: number | null }): Promise<{ ok: true; log: SetLog } | { ok: false; error: 'load' | 'reps' }>` — `parseLoad(loadText)` nulo → `error: 'load'`; `repsText` não é inteiro `>= 1` → `error: 'reps'`; carga `0` é válida (peso corporal); reenviar o mesmo `sessionId+exerciseId+setIndex` atualiza a mesma linha (mesmo `id`).
  - `finishSession(id: string, rating: number | null): Promise<void>` (`status: 'finished'`, `ended_at`); `discardSession(id: string): Promise<void>` (`status: 'discarded'` e `softDelete` de suas `set_logs`).
  - `lastPerformance(exerciseId: string): Promise<PerfSet[] | null>` — séries da sessão `finished` mais recente que contém o exercício.
  - `summary.ts`: `computeSummary(sets: SetLog[], startedAt: string, endedAt: string): { volumeKg: number; setsDone: number; durationMin: number }` (volume = Σ carga × reps; duração arredondada em minutos); `detectPRs(current: SetLog[], history: SetLog[]): Array<{ exerciseId: string; load: number; reps: number }>` — por exercício, melhor série atual = maior carga, desempate por mais repetições; é recorde se maior que a maior carga do `history` daquele exercício (carga igual com mais repetições também conta); exercício sem `history` **não** gera recorde.
  - `SessionScreen` conforme `docs/design/Session.dc.html`: cronômetro do `started_at`, exercício atual e "SÉRIE n DE N", steppers de carga (passo 2,5) e reps (passo 1), seletor RIR 0–4+, sugestão do Coach via `suggestNext(lastPerformance)`, descanso com contagem regressiva (duração = `rest_seconds` do item) iniciada ao concluir a série, botão "Concluir série". Botão de encerrar leva a `Finish` (`docs/design/Finish.dc.html`: "Encerrar e salvar", "Pausar e continuar depois" = volta à HOME mantendo `active`, "Voltar ao treino", "Descartar este treino" → confirmação conforme `Discard.dc.html`). Erro de gravação (por exemplo cota do IndexedDB) mostra o cartão de `StateError.dc.html`, mantém os valores na tela e oferece "Tentar de novo".
  - `SummaryScreen` conforme `docs/design/Summary.dc.html` (duração, volume, séries, recordes, nota 1–5 opcional que chama `finishSession(id, rating)`).

- [ ] **Step 1:** Testes em `summary.test.ts`: `computeSummary` com séries `[{60×10},{60×10},{65×8}]` → volume `1720`, `setsDone: 3`, duração de `startedAt`/`endedAt` com 52 min → `52`; `detectPRs` — 65×8 contra histórico máx. 60 → 1 recorde; 60×11 contra histórico 60×10 → recorde por repetições; igual ao histórico → nenhum; exercício sem histórico → nenhum.
- [ ] **Step 2:** Testes em `session.test.ts`: `startSession` duas vezes devolve o mesmo id; `logSet` com `loadText:'62,5'` grava `load_kg === 62.5`; `loadText:''` → `error:'load'`; `loadText:'-5'` → `error:'load'`; `repsText:'0'` → `error:'reps'`; `repsText:''` → `error:'reps'`; `loadText:'0'` com `repsText:'12'` → ok; mesma série registrada duas vezes mantém 1 linha com o `id` original; `getActiveSession` devolve a sessão **depois de `db.close()` + reabrir** (simula recarregar a página) com as séries já feitas; `discardSession` deixa `status:'discarded'` e as séries com `deleted_at`; `lastPerformance` ignora sessões `discarded`/`active`.
- [ ] **Step 3:** `npx vitest run src/session` → FAIL → implementar `summary.ts`, `session.ts` → PASS.
- [ ] **Step 4:** Implementar as telas. `routes.tsx`: ao abrir o app com sessão `active`, a HOME mostra o cartão "Treino em andamento · Continuar".
- [ ] **Step 5:** Verificação manual (navegador, DevTools → Network → Offline): iniciar Upper A, registrar 2 séries, recarregar a página → volta à sessão com as 2 séries; digitar `62,5`; encerrar → resumo mostra recorde só quando há histórico; descartar → confirmação → ficha volta sem a sessão. Commit.

```bash
git add -A && git commit -m "Sessao de treino com descanso, encerrar, descartar e resumo"
```

---

### Task 11: HOME

**Files:**
- Create: `src/home/today.ts`, `src/home/Home.tsx`, `src/ui/GlassCard.tsx`
- Test: `src/home/today.test.ts`

**Interfaces:**
- Consumes: `listRoutines` (Task 9); `suggestNext`, `explain`, `lastPerformance` (Tasks 8, 10); `pendingCount`; `useOnline` (Task 4).
- Produces: `pickToday(routines: Routine[], weekday: number): Routine | undefined` — `weekday` 0 = domingo; devolve a ficha com `day_of_week === weekday`; sem ficha no dia devolve `undefined` (dia de descanso); `greeting(hour: number): string` (`<12` "Bom dia", `<18` "Boa tarde", senão "Boa noite"); `coachCard(routineItems): Promise<{ exerciseName: string; suggestion: Suggestion; text: string } | null>` (primeiro exercício da ficha com histórico; `null` se nenhum).
- `Home` conforme `docs/design/Main.dc.html`, **somente** os cartões de etapa 1: saudação e data, "TREINO DE HOJE" (ou "Dia de descanso" com atalho para TRAIN), "COACH SUGERE" com `Aceitar` (grava a carga sugerida como padrão do próximo `SessionScreen` em `meta.accepted:<exerciseId>`) e `Ajustar` (abre a ficha), cartão "Treino em andamento", e o indicador de sincronização (`Sincronizado` / `Aguardando envio N itens` / `Sem internet` como em `StateOffline.dc.html`). Cartões de Nutrição, Água e Corpo **não** aparecem (etapa 2).

- [ ] **Step 1:** Testes: `pickToday` terça → Upper A; sábado → `undefined`; `greeting(8)`, `(15)`, `(21)`; `coachCard` sem nenhuma sessão concluída → `null`.
- [ ] **Step 2:** FAIL → implementar → PASS (`npx vitest run src/home`). Implementar `Home.tsx` e `GlassCard`.
- [ ] **Step 3:** Verificação manual em 390×844 e 360×800 (DevTools): sem texto cortado nem sob a navegação flutuante. Commit.

```bash
git add -A && git commit -m "HOME com treino de hoje, Coach e estado de sincronizacao"
```

---

### Task 12: PWA, offline e instalação no iPhone/Android

**Files:**
- Create: `pwa-assets.config.ts`, `public/logo.svg`, `src/lib/InstallHint.tsx`
- Modify: `vite.config.ts` (plugin PWA), `index.html`

**Interfaces:**
- Produces: manifesto (`name: 'AFTERSTEP'`, `short_name: 'AFTERSTEP'`, `lang: 'pt-BR'`, `display: 'standalone'`, `background_color` e `theme_color` `#090A0C`, `start_url: '/afterstep/'`, `scope: '/afterstep/'`, ícones 192, 512 e maskable 512 gerados de `public/logo.svg` por `@vite-pwa/assets-generator`); service worker `generateSW` com pré-cache de todo o build e `registerType: 'autoUpdate'`; `<meta name="apple-mobile-web-app-capable" content="yes">`, `apple-mobile-web-app-status-bar-style` `black-translucent`, `<link rel="apple-touch-icon">`, `viewport-fit=cover` e `theme-color`; `InstallHint` (`props: {}`) mostra uma vez, no Safari do iPhone fora do modo instalado, "Para instalar: toque em Compartilhar e depois em Adicionar à Tela de Início" (detecta por `navigator.userAgent` iOS e `!navigator.standalone`) e, no Android, usa o evento `beforeinstallprompt` para um botão "Instalar app". Dispensável (guarda `meta.install_dismissed`).
- Logo: marca simples (letras "A" em Acid Lime sobre Void Black), sem imitar marcas existentes.

- [ ] **Step 1:** Implementar conforme Interfaces; `npm run build` gera `dist/sw.js` e `dist/manifest.webmanifest` (verificar com `ls dist`).
- [ ] **Step 2:** Verificação manual: `npm run preview`, abrir a URL; DevTools → Application → Manifest sem erros e "Installable"; marcar **Offline** e recarregar → o app abre, a sessão de login continua e registrar uma série funciona; voltar online → indicador passa de "Aguardando envio" para "Sincronizado" e a linha aparece no Supabase (Table Editor → `set_logs`).
- [ ] **Step 3:** Commit, push, esperar o deploy; no Android abrir a URL pública e instalar; no iPhone abrir no Safari, Compartilhar → Adicionar à Tela de Início, abrir pelo ícone em modo avião e confirmar que abre (o dono faz esta checagem em aparelho real e reporta).

```bash
git add -A && git commit -m "PWA instalavel com service worker, icones e dica de instalacao"
```

---

### Task 13: Perfil e painel de administrador

**Files:**
- Create: `src/profile/ProfileScreen.tsx`, `src/admin/admin.ts`, `src/admin/AdminPanel.tsx`
- Modify: `src/routes.tsx` (`/perfil`, `/admin` atrás de `RequireAdmin`), `src/ui/FloatingNav.tsx` consumidores (item "Admin" só se `isAdmin`)
- Test: `src/admin/admin.test.ts`

**Interfaces:**
- Consumes: `supabase`, `useAuth`, `signOut`, `checkSignOut` (Task 5); `saveProfile` (Task 6).
- Produces (`admin.ts`, todas chamam `supabase.rpc` e devolvem `{ ok: true; data } | { ok: false; error: string }`): `listUsers()` → `AdminUser[]` com `{ id, email, created_at, last_sign_in_at, last_sync_at, disabled, role, sessions_count, invite_code }`; `setDisabled(userId: string, disabled: boolean)`; `deleteUser(userId: string)`; `createInvite(maxUses: number)` → `string`; `revokeInvite(code: string)`; `listInvites()` → `Array<{ code, max_uses, uses, revoked, created_at }>` (função SQL `admin_list_invites()` adicionada em `0002_admin_invites.sql`, com a mesma checagem `is_admin()`); `exercisesAdmin`: `saveExercise(input: { id?: string; slug: string; name: string; muscle_group: string; equipment: string | null })` e `removeExercise(id: string)` (usam `upsert` com `updated_at = now`/`deleted_at` na tabela `exercises`, permitido pela RLS do admin).
- `ProfileScreen` conforme `docs/design/Profile.dc.html`: nome, objetivo e dias por semana editáveis (`saveProfile`), "Sair da conta" (usa `signOut`; se `'needs_confirmation'` mostra aviso "Você tem N itens que ainda não foram enviados. Sair agora vai perdê-los." com "Sair mesmo assim" / "Cancelar"), versão do app (de `package.json`), link "Painel de administrador" só para admin. Itens "Dados e privacidade", "Unidades", "Lembretes", "Modo privado" ficam ocultos nesta etapa (etapa 3).
- `AdminPanel`: abas **Usuários** (tabela com e-mail, criado em, último acesso, última sincronização, nº de treinos, convite usado, botões Desativar/Reativar e Excluir; Excluir exige digitar o e-mail do usuário para confirmar e mostra "Isso apaga a conta e todos os dados e não pode ser desfeito"), **Convites** (criar com nº de usos, revogar, ver usos) e **Exercícios** (lista, adicionar, editar, remover). Nunca exibe treinos nem medidas.

- [ ] **Step 1:** Testes em `admin.test.ts` (`supabase.rpc` mockado): `listUsers` chama `admin_list_users` e mapeia o resultado; erro do RPC vira `{ ok: false, error }`; `deleteUser` chama `admin_delete_user` com `{ p_user }`; `setDisabled` chama `admin_set_disabled` com `{ p_user, p_disabled }`; `createInvite(5)` chama `admin_create_invite` com `{ p_max_uses: 5 }` e devolve o código.
- [ ] **Step 2:** FAIL → implementar `admin.ts` → PASS. Escrever `0002_admin_invites.sql`; o dono executa no SQL Editor; acrescentar um caso a `tests/rls/rls.test.ts` (usuário comum chamando `admin_list_invites` recebe erro) e rodar `npm run test:rls` → PASS.
- [ ] **Step 3:** Implementar `ProfileScreen` e `AdminPanel`.
- [ ] **Step 4 (checkpoint com o dono):** o dono cria a própria conta pelo app com o convite e roda no SQL Editor: `update profiles set role = 'admin' where id = (select id from auth.users where email = '<EMAIL-DO-DONO>');`. Recarregar o app → aparece o painel. Verificar: criar convite, criar conta de teste com ele, desativar (o login dessa conta falha com "Conta desativada"), reativar, excluir (a conta some e o login falha).
- [ ] **Step 5:** Commit.

```bash
git add -A && git commit -m "Perfil e painel de administrador (usuarios, convites, exercicios)"
```

---

### Task 14: Aceite da etapa 1

**Files:**
- Modify: `README.md` (como rodar, como testar, como convidar, como promover administrador, limites conhecidos)

- [ ] **Step 1:** `npm test` e `npm run test:rls` → tudo PASS; `npm run build` → sem erro nem aviso de tipos.
- [ ] **Step 2:** Checklist de aceite no site publicado, em iPhone (Safari instalado), Android e computador, anotando o resultado de cada item no README:
  1. Cadastro com convite válido funciona; convite inválido é recusado com a mensagem certa.
  2. Consentimento: opcionais desligados; sem aceitar não avança.
  3. Fichas iniciais aparecem; criar, editar e excluir ficha.
  4. Treino completo **em modo avião**: iniciar, 4 séries, encerrar, resumo.
  5. Reabrir online: indicador vai a "Sincronizado" e as linhas aparecem no Supabase; nenhuma duplicada.
  6. Dois aparelhos com a mesma conta: ficha editada em um aparece no outro após sincronizar.
  7. Sair da conta com pendências offline pede confirmação.
  8. Administrador: criar convite, desativar, excluir; usuário comum não vê `/admin`.
  9. Com a conta de teste, confirmar no Table Editor que o painel não expõe treinos.
- [ ] **Step 3:** Commit e `git push`; confirmar o deploy verde.

```bash
git add -A && git commit -m "Aceite da etapa 1 e README"
```

---

## Auto-revisão

- Cobertura da especificação: contas/convite (2, 5), consentimento/aviso de beta (6), onboarding (6), HOME (11), TRAIN/fichas/seletor (7, 9), sessão/encerrar/descartar/resumo (10), Coach (8), sync/offline (4, 12), perfil/admin (13), publicação (1, 14). Água, nutrição, medidas, check-in, evolução, privacidade completa: etapas 2 e 3, fora deste plano.
- Tipos consistentes: `SyncTable`, `SYNC_TABLES`, `saveRow`, `softDelete`, `pendingCount`, `Remote`, `syncOnce`, `PerfSet/Target/Suggestion`, `lastPerformance` usados com os mesmos nomes nas tasks consumidoras.
- Pontos que dependem do dono: Task 2 (SQL no editor, convite, confirmação de e-mail desligada), Task 12 (teste em iPhone), Task 13 (promoção a admin).

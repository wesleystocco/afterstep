# AFTERSTEP — Base visual e Água: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar as fatias 0 (base visual) e 1 (Água) do app completo: sistema de design refinado, componentes reutilizáveis e a função Água funcionando offline, sincronizada e publicada.

**Architecture:** Mesma arquitetura da etapa 1 (IndexedDB primeiro, `dirty`, motor de sincronização genérico por tabela). `water_logs` entra em `SYNC_TABLES`; a meta de água viaja em `profiles.water_goal_ml`. Os componentes novos ficam em `src/ui/` e serão reaproveitados pelas próximas fatias (Check-in, Medidas, Nutrição, Evolução).

**Tech Stack:** React 19, TypeScript, Vite 8, Dexie 4, Supabase, Vitest + Testing Library + fake-indexeddb. **Nenhuma dependência nova.**

**Spec:** `docs/superpowers/specs/2026-12-16-afterstep-completo-design.md` (fatias 0 e 1) e, para o que já existe, `docs/superpowers/specs/2026-12-15-afterstep-web-beta-design.md`. Telas de referência: `docs/design/Water.dc.html`, `QuickAdd.dc.html`, `Main.dc.html`, `StateOffline.dc.html`, `StateError.dc.html`, `StateEmpty.dc.html`.

**Branch:** `etapa-2-funcoes` (nunca commitar na `main`).

## Global Constraints

- Somente pt-BR; unidades kg, cm, **ml e L**; vírgula decimal na tela (`1,25 L`).
- Tema escuro único; cores só pelos tokens de `src/styles/tokens.css`; fontes já instaladas (Space Grotesk, Inter).
- Alvo de toque mínimo 44 px; `prefers-reduced-motion` desliga as animações.
- Sem biblioteca nova (gráficos virão em SVG à mão na fatia de Evolução; **não** construir gráficos agora).
- Água pertence à permissão **Nutrição** (`consent.optional.nutrition`); desligada, a HOME não mostra nada e nada é coletado.
- O dia é sempre a **data local do aparelho**; não existe coluna `day` em `water_logs`.
- Toda tabela nova: RLS `user_id = auth.uid() and is_active()`, gatilhos `a_lww` e `b_seq`, SQL **repetível** (`if not exists`).
- O administrador nunca vê água (`admin_list_users` não muda).
- Commits terminam com `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Nenhum segredo no repositório.
- Ordem de publicação: SQL executado pelo dono e `npm run test:rls` verde **antes** do merge na `main`.

## Review Focus

1. Meia-noite: ml registrado às 23:59 conta no dia certo e não no seguinte; às 00:00 abre o dia novo (Task 7).
2. Quantidade estranha em "Outra quantidade": vazio, 0, negativo, `250,5`, texto, acima de 3000 → mensagem clara e nenhuma linha criada (Task 7).
3. Desfazer (×) remove da soma na hora e a exclusão sincroniza como `deleted_at` (Tasks 7 e 6).
4. App novo com o SQL ainda não aplicado: o treino e as demais tabelas continuam sincronizando; só a água fica pendente (Task 1).
5. Permissão Nutrição desligada: HOME sem cartão de água, `/agua` pede o consentimento antes de registrar, e ligar persiste no perfil (Tasks 9 e 10).

---

## Mapa de arquivos

```
Criar:   src/ui/icons.tsx            src/ui/Ring.tsx           src/ui/EmptyState.tsx
         src/ui/Skeleton.tsx         src/ui/Sheet.tsx          src/ui/ErrorBoundary.tsx
         src/ui/OfflineBanner.tsx    src/ui/primitives.css     src/ui/QuickAddSheet.tsx
         src/water/water.ts          src/water/Water.tsx       src/water/water.css
         supabase/migrations/0002_water.sql
Alterar: src/styles/tokens.css       src/styles/global.css     src/ui/ui.css
         src/ui/FloatingNav.tsx(.css) src/ui/AppLayout.tsx     src/App.tsx
         src/sync/engine.ts          src/sync/remote.ts        src/db/types.ts
         src/db/local.ts             src/profile/profile.ts    src/lib/format.ts
         src/home/Home.tsx           src/routes.tsx            tests/rls/rls.test.ts
```

---

### Task 1: Falha em uma etapa não trava a sincronização

**Files:**
- Modify: `src/sync/engine.ts`
- Test: `src/sync/engine.test.ts`

**Interfaces:**
- Produces: `syncOnce(remote)` continua devolvendo `SyncResult = { pushed; pulled; error?: string }`; agora `error` guarda a **primeira** falha e todas as demais etapas ainda rodam.

- [ ] **Step 1: Escrever os testes que falham** (no `describe` do motor, com o `Remote` falso já usado no arquivo):
  - `'a failing profile push does not stop the tables'`: `pushProfile` lança; uma `routines` suja vira enviada e `dirty` 0; `result.error` contém a mensagem.
  - `'a failing table does not stop the next ones'`: `push('routines', …)` lança; uma linha suja de `workout_sessions` é enviada; a de `routines` continua `dirty` 1 e o cursor de `routines` não muda.
  - `'sync of a clean database reports no error'`: `result.error` é `undefined`.
- [ ] **Step 2:** `npx vitest run src/sync/engine.test.ts` → os dois primeiros FALHAM (o segundo lote nunca roda).
- [ ] **Step 3:** Em `run`, trocar o único `try/catch` por um helper `attempt(step: () => Promise<number | void>)` que captura o erro, guarda só o primeiro em `result.error` e segue. Cada etapa (perfil, exercícios, e **cada** `pushTable`/`pullTable` separadamente) passa por ele. O `last_sync_at` final só é gravado se nenhuma etapa falhou.
- [ ] **Step 4:** `npx vitest run` → tudo PASS.
- [ ] **Step 5: Commit**

```bash
git add src/sync && git commit -m "Sincronizacao segue adiante quando uma etapa falha"
```

---

### Task 2: Tokens, movimento e ícones

**Files:**
- Modify: `src/styles/tokens.css`, `src/styles/global.css`, `src/ui/ui.css`
- Create: `src/ui/icons.tsx`
- Test: `src/ui/icons.test.tsx`

**Interfaces:**
- Produces: `type IconName = 'home' | 'dumbbell' | 'user' | 'plus' | 'droplet' | 'check' | 'close' | 'chevron-left' | 'chevron-right' | 'alert' | 'wifi-off' | 'trash'`; `Icon({ name, size?: number /* 22 */, title?: string }): JSX.Element` (SVG 24×24, `stroke="currentColor"`, `aria-hidden="true"` quando não há `title`, `role="img"` e `<title>` quando há). Tokens CSS novos: `--surface-glass`, `--border-glass`, `--shadow-card`, `--glow-lime`, `--focus-ring`, `--radius-card: 24px`, `--radius-pill`, `--ease-out: cubic-bezier(.2,.8,.2,1)`, `--dur-fast: 120ms`, `--dur: 220ms`, `--page-bg` (gradiente radial lima no canto superior direito sobre `--void`, como em `Main.dc.html`).

- [ ] **Step 1: Teste que falha** em `icons.test.tsx`: `Icon` sem `title` tem `aria-hidden="true"`; com `title="Início"` expõe `role="img"` e o nome acessível; `size={30}` define `width`/`height` 30; todos os `IconName` renderizam um `<svg>` com ao menos um `path`.
- [ ] **Step 2:** rodar o teste → FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar `icons.tsx` (mapa `name → d` de caminhos; reaproveitar os caminhos já usados em `AppLayout.tsx` para home, haltere e usuário; traço 2, pontas redondas). Atualizar `tokens.css` com os valores acima: `--surface-glass: linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.03))`, `--border-glass: rgba(255,255,255,.10)`, `--shadow-card: 0 1px 0 rgba(255,255,255,.06) inset, 0 12px 32px rgba(0,0,0,.45)`, `--glow-lime: 0 0 24px rgba(183,243,77,.25)`, `--focus-ring: 0 0 0 3px rgba(183,243,77,.45)`. `.glass` em `ui.css` passa a usar surface, borda e sombra; `:focus-visible` global usa `--focus-ring`; `@media (prefers-reduced-motion: reduce)` zera `--dur`/`--dur-fast` e as animações.
- [ ] **Step 4:** `npx vitest run src/ui/icons.test.tsx && npx tsc -p .` → PASS.
- [ ] **Step 5: Commit**

```bash
git add src/styles src/ui && git commit -m "Tokens de profundidade e movimento, conjunto de icones"
```

---

### Task 3: Ring, EmptyState, Skeleton e Sheet

**Files:**
- Create: `src/ui/Ring.tsx`, `src/ui/EmptyState.tsx`, `src/ui/Skeleton.tsx`, `src/ui/Sheet.tsx`, `src/ui/primitives.css`
- Test: `src/ui/primitives.test.tsx`

**Interfaces:**
- Consumes: `Icon`, `IconName` (Task 2).
- Produces:
  - `ringGeometry(value: number, radius: number): { circumference: number; dashOffset: number; clamped: number }` — `value` 0..N; `clamped = min(max(value,0),1)`; `dashOffset = circumference * (1 - clamped)`.
  - `Ring({ value: number; size?: number /*160*/; stroke?: number /*12*/; label: ReactNode; sublabel?: string; ariaLabel: string })` — `role="progressbar"`, `aria-valuemin 0`, `aria-valuemax 100`, `aria-valuenow = round(clamped*100)`.
  - `EmptyState({ icon: IconName; title: string; text?: string; action?: ReactNode })`.
  - `Skeleton({ width?: string; height?: string })` (bloco com brilho; sem texto).
  - `Sheet({ open: boolean; onClose: () => void; title: string; children: ReactNode })` — `role="dialog"` `aria-modal="true"` `aria-label={title}`; fecha com Esc e ao clicar no fundo; não renderiza nada quando `open` é falso.

- [ ] **Step 1: Testes que falham**: `ringGeometry(0.5, 50)` → `dashOffset` igual à metade de `circumference`; `ringGeometry(1.4, 50).clamped === 1`; `ringGeometry(-1, 50).clamped === 0`. `Ring` com `value={0.5}` tem `aria-valuenow="50"`; com `1.4` também limita a `100`. `EmptyState` mostra título, texto e ação. `Sheet` fechado não renderiza; aberto expõe `dialog`; Esc chama `onClose` uma vez; clique no fundo chama `onClose`; clique dentro do painel não chama.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** Implementar os quatro componentes e `primitives.css` (anel com `stroke-linecap: round`, transição de `stroke-dashoffset` em `--dur` e `--ease-out`; `Sheet` sobe de baixo com `transform` e respeita movimento reduzido; botões internos com alvo ≥ 44 px).
- [ ] **Step 4:** `npx vitest run src/ui && npx tsc -p .` → PASS.
- [ ] **Step 5: Commit**

```bash
git add src/ui && git commit -m "Componentes base: anel, estado vazio, esqueleto e painel inferior"
```

---

### Task 4: Fronteira de erro e aviso offline

**Files:**
- Create: `src/ui/ErrorBoundary.tsx`, `src/ui/OfflineBanner.tsx`
- Modify: `src/App.tsx`, `src/ui/AppLayout.tsx`
- Test: `src/ui/resilience.test.tsx`

**Interfaces:**
- Consumes: `EmptyState`, `Button`, `useOnline` (`src/lib/online.ts`).
- Produces: `ErrorBoundary({ children })` — captura erro de renderização e mostra `EmptyState` `icon="alert"` título "Algo deu errado", texto "Seus dados continuam salvos neste aparelho.", botão "Recarregar" (`window.location.reload`); `OfflineBanner()` — com `useOnline() === false` mostra, em `role="status"`, "Sem internet. O que você registrar fica salvo neste aparelho."; online não renderiza nada.

- [ ] **Step 1: Testes que falham**: filho que lança → aparece "Algo deu errado" e "Recarregar"; filho normal passa direto; `OfflineBanner` com `navigator.onLine=false` (disparar `offline`) mostra o texto, e some após `online`.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** Implementar; `App` envolve tudo em `ErrorBoundary`; `AppLayout` renderiza `OfflineBanner` acima do `Outlet`.
- [ ] **Step 4:** `npx vitest run && npx tsc -p .` → PASS.
- [ ] **Step 5: Commit**

```bash
git add src && git commit -m "Tela de erro com recarregar e aviso global de offline"
```

---

### Task 5: Camada local de dados da Água

**Files:**
- Modify: `src/db/types.ts`, `src/db/local.ts`, `src/profile/profile.ts`, `src/sync/engine.ts`, `src/lib/format.ts`
- Test: `src/db/water-schema.test.ts`, `src/lib/format.test.ts`, `src/sync/engine.test.ts`

**Interfaces:**
- Produces:
  - `SyncTable` ganha `'water_logs'`; `SYNC_TABLES` ganha `'water_logs'` **no fim**.
  - `WaterLog extends SyncRow { ml: number; logged_at: string }`; `TableRows.water_logs: WaterLog`.
  - Dexie `version(2)` adiciona `water_logs: 'id, logged_at, dirty'` (as demais lojas inalteradas).
  - `Profile.water_goal_ml: number` (padrão 2500); `saveProfile` aceita `water_goal_ml` no patch; o motor envia e recebe o campo (`ProfilePatch`, `RemoteProfile`).
  - `formatLiters(ml: number): string` — `1250 → "1,25 L"`, `2500 → "2,5 L"`, `0 → "0 L"`, `150 → "0,15 L"`, `3000 → "3 L"` (até 2 casas, sem zeros à direita, vírgula).

- [ ] **Step 1: Testes que falham**: `water-schema.test.ts` grava uma linha com `saveRow('water_logs', { id, ml: 250, logged_at })` e a lê; `pendingCount()` conta 1; abrir o banco já existente em versão 1 com dados de `routines` e atualizar para a 2 preserva as rotinas. `formatLiters` com os cinco casos acima. No motor: uma `water_logs` suja é enviada na ordem **depois** de `set_logs`; `saveProfile({ water_goal_ml: 3000 })` marca o perfil sujo e o motor o envia em `pushProfile`.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** Implementar os tipos, a versão 2 do Dexie, o campo no perfil (default 2500 em `getProfile`/`saveProfile` quando ausente), o envio e o recebimento em `syncProfile`, e `formatLiters` em `format.ts`.
- [ ] **Step 4:** `npx vitest run && npx tsc -p .` → PASS (todos os testes antigos continuam verdes).
- [ ] **Step 5: Commit**

```bash
git add src && git commit -m "Tabela local de agua, meta no perfil e formatador de litros"
```

---

### Task 6: SQL da Água e testes de segurança

**Files:**
- Create: `supabase/migrations/0002_water.sql`
- Modify: `tests/rls/rls.test.ts`

**Interfaces:**
- Produces: tabela `public.water_logs (id uuid pk, user_id uuid not null default auth.uid() references auth.users on delete cascade, ml smallint not null check (ml between 1 and 3000), logged_at timestamptz not null, updated_at timestamptz not null default now(), deleted_at timestamptz, server_seq bigint)`; gatilhos `a_lww` (before update) e `b_seq` (before insert or update) usando `sync_lww()` e `sync_seq_stamp()`; RLS ligada com política `own_rows` igual às demais; `alter table public.profiles add column if not exists water_goal_ml int not null default 2500 check (water_goal_ml between 500 and 10000)`; `grant update (water_goal_ml) on public.profiles to authenticated`. Tudo com `if not exists` ou `drop … if exists` antes de criar, para rodar duas vezes sem erro.

- [ ] **Step 1: Testes** (novos casos dentro do `describe` existente, usando os helpers `signup`/`newClient`): `'agua: usuario nao ve a agua de outro'`; `'agua: ml fora de 1 a 3000 e recusado'`; `'agua: upsert repetido nao duplica e edicao antiga nao vence'`; `'perfil: usuario altera a propria meta de agua e nao a de outro'`; `'perfil: meta de agua fora de 500 a 10000 e recusada'`.
- [ ] **Step 2:** Escrever `0002_water.sql`.
- [ ] **Step 3 (checkpoint do dono):** o dono cola o `0002_water.sql` no SQL Editor e executa (deve responder "Success"); rodar uma **segunda vez** também não pode dar erro.
- [ ] **Step 4:** `npm run test:rls` → todos PASS (os 9 antigos mais os novos).
- [ ] **Step 5: Commit**

```bash
git add supabase tests && git commit -m "SQL e testes de seguranca da agua"
```

---

### Task 7: Regras da Água (`water.ts`)

**Files:**
- Create: `src/water/water.ts`
- Test: `src/water/water.test.ts`

**Interfaces:**
- Consumes: `saveRow`, `softDelete` (`src/db/repo.ts`), `db`, `newId`, `getProfile`/`saveProfile`, `WaterLog`.
- Produces:
  - `localDay(d?: Date): string` → `'YYYY-MM-DD'` na hora local.
  - `parseMl(text: string): number | null` — aceita só inteiros de 1 a 3000 (com espaços nas pontas); `''`, `'0'`, `'-5'`, `'250,5'`, `'250.5'`, `'abc'`, `'3001'` → `null`.
  - `addWater(ml: number, at?: Date): Promise<{ ok: true; log: WaterLog } | { ok: false; error: 'ml' }>`.
  - `removeWater(id: string): Promise<void>` (exclusão lógica).
  - `listWater(day?: string): Promise<WaterLog[]>` — do dia local, sem excluídas, ordem de `logged_at`.
  - `sumMl(logs: WaterLog[]): number`.
  - `getWaterGoalMl(): Promise<number>` (2500 se não houver perfil) e `setWaterGoalMl(ml: number): Promise<{ ok: true } | { ok: false; error: 'goal' }>` (aceita 500 a 10000, inteiro).

- [ ] **Step 1: Testes que falham** (RED) cobrindo: `parseMl` nos oito casos acima e `' 250 '` → 250; `addWater(250)` grava `dirty: 1` e `ml: 250`; `addWater(0)` e `addWater(3001)` devolvem `{ ok: false, error: 'ml' }` e não gravam; **meia-noite**: `addWater(250, new Date(2026, 11, 15, 23, 59))` e `addWater(500, new Date(2026, 11, 16, 0, 0))` → `listWater('2026-12-15')` tem só o primeiro e `listWater('2026-12-16')` só o segundo; `removeWater` tira da lista e da soma e deixa `deleted_at` preenchido e `dirty: 1`; `listWater` vem ordenada; `getWaterGoalMl()` devolve 2500 sem perfil e o valor salvo depois de `setWaterGoalMl(3000)`; `setWaterGoalMl(100)` e `(10001)` → `{ ok: false, error: 'goal' }`.
- [ ] **Step 2:** `npx vitest run src/water` → FAIL ("Failed to resolve import").
- [ ] **Step 3:** Implementar. `listWater` consulta o índice `logged_at` entre o início do dia local e o início do seguinte (convertidos para ISO) e filtra `deleted_at === null`.
- [ ] **Step 4:** `npx vitest run src/water && npx tsc -p .` → PASS.
- [ ] **Step 5: Commit**

```bash
git add src/water && git commit -m "Regras da agua: registrar, desfazer, soma do dia e meta"
```

---

### Task 8: Botão "+" e painel Adicionar

**Files:**
- Create: `src/ui/QuickAddSheet.tsx`
- Modify: `src/ui/FloatingNav.tsx`, `src/ui/FloatingNav.css`, `src/ui/AppLayout.tsx`
- Test: `src/ui/quickadd.test.tsx`

**Interfaces:**
- Consumes: `Sheet`, `Icon`, `addWater`, `listRoutines`/`pickToday` (`src/train`, `src/home/today.ts`), `useNavigate`.
- Produces: `FloatingNav({ items, onAdd? })` — com `onAdd`, mostra no meio da barra um botão redondo lima, `aria-label="Adicionar"`, alvo ≥ 52 px; `QuickAddSheet({ open, onClose })` — título "Adicionar", itens: **"Começar treino"** (subtítulo com o nome da ficha de hoje, ou "Escolha uma ficha"; vai para a ficha do dia ou `/treino`) e **"Registrar água"** (subtítulo "+250 ml com um toque"; chama `addWater(250)`, fecha e vai para `/agua`). Cada item é um botão de ≥ 56 px de altura. Fatias futuras acrescentam itens à mesma lista.

- [ ] **Step 1: Testes que falham**: `FloatingNav` sem `onAdd` não mostra o botão; com `onAdd` ele existe e dispara o callback; `QuickAddSheet` aberto mostra os dois itens; tocar "Registrar água" cria uma linha de 250 ml em `water_logs` e chama `onClose`; sem ficha para hoje o subtítulo é "Escolha uma ficha".
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** Implementar; `AppLayout` guarda `open` e liga o `+` ao painel; trocar os ícones soltos da barra por `Icon`.
- [ ] **Step 4:** `npx vitest run && npx tsc -p .` → PASS.
- [ ] **Step 5: Commit**

```bash
git add src/ui && git commit -m "Botao de adicionar na barra com painel de acoes rapidas"
```

---

### Task 9: Tela Água e permissão Nutrição

**Files:**
- Create: `src/water/Water.tsx`, `src/water/water.css`
- Modify: `src/routes.tsx`, `src/profile/profile.ts`
- Test: `src/water/Water.test.tsx`

**Interfaces:**
- Consumes: `Ring`, `Sheet`, `EmptyState`, `Skeleton`, `Icon`, `Screen`, `Button`, `Field`, tudo de `water.ts`, `formatLiters`, `getProfile`, `saveProfile`.
- Produces: `nutritionEnabled(profile: Profile | undefined): boolean` em `profile.ts` (`profile?.consent?.optional.nutrition === true`); `setNutritionConsent(on: boolean): Promise<void>` (altera só `optional.nutrition`, mantém o resto do consentimento); rota `/agua` dentro de `AppLayout`; `Water()` conforme `Water.dc.html`: anel com `formatLiters(total)` e "de {meta} · {pct}%"; botões **+150 ml**, **+250 ml**, **+500 ml**; **Outra quantidade** (abre `Sheet` com campo numérico em ml; erro "Informe um número inteiro de ml, de 1 a 3000" sem fechar); lista "Hoje" com horário `HH:mm`, quantidade e botão **×** (`aria-label="Remover 250 ml das 08:05"`); "Meta: 2,5 L · Alterar" (abre `Sheet` com ml; erro "A meta deve ficar entre 500 e 10000 ml"). Sem registros: `EmptyState icon="droplet"` "Nenhuma água hoje". Com a permissão desligada a tela inteira vira `EmptyState` "Ative água e nutrição", texto dizendo o que será guardado ("quantidades de água e, depois, refeições; só você vê") e botão "Ativar" que chama `setNutritionConsent(true)`.

- [ ] **Step 1: Testes que falham** (Testing Library, perfil com consentimento): com permissão desligada aparece "Ative água e nutrição", **nenhuma** linha é criada e clicar "Ativar" grava `optional.nutrition = true` no perfil sujo, mantendo `accepted_at`; ligado, tocar "+250 ml" mostra "0,25 L" e a linha na lista; "Outra quantidade" com `0`, vazio e `250,5` mostra o erro e não cria linha; com `300` cria; "×" remove e o total volta; a meta alterada para 3000 muda o texto para "de 3 L"; porcentagem acima de 100 não quebra o anel (`aria-valuenow` 100).
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** Implementar tela, CSS (anel grande central, botões em pílula, lista em cartão de vidro; alvos ≥ 44 px) e a rota; `setNutritionConsent` em `profile.ts`.
- [ ] **Step 4:** `npx vitest run && npx tsc -p . && npm run build` → PASS, sem erro.
- [ ] **Step 5:** Conferência visual a 375 px no navegador (anel, botões, lista, estado vazio, estado desligado) e com "reduzir movimento" ligado.
- [ ] **Step 6: Commit**

```bash
git add src && git commit -m "Tela de agua com anel, atalhos, desfazer e meta"
```

---

### Task 10: Cartão de Água na HOME

**Files:**
- Modify: `src/home/Home.tsx`, `src/home/home.css`
- Test: `src/home/Home.test.tsx`

**Interfaces:**
- Consumes: `listWater`, `sumMl`, `getWaterGoalMl`, `addWater`, `nutritionEnabled`, `getProfile`, `Ring`, `formatLiters`.
- Produces: cartão "Água" na HOME (anel pequeno, "{total} de {meta}" e botão **+250 ml**) **apenas** com a permissão Nutrição ligada; o cartão inteiro leva a `/agua` e o botão de +250 ml não navega.

- [ ] **Step 1: Testes que falham**: permissão desligada → texto "Água" ausente; ligada → mostra "0 L de 2,5 L"; tocar "+250 ml" atualiza para "0,25 L de 2,5 L" sem sair da HOME.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** Implementar o cartão (carregado junto do `load()` da HOME, com `Skeleton` enquanto carrega).
- [ ] **Step 4:** `npx vitest run && npx tsc -p .` → PASS.
- [ ] **Step 5: Commit**

```bash
git add src/home && git commit -m "Cartao de agua na HOME"
```

---

### Task 11: Verificação final e publicação

- [ ] **Step 1:** `npm test`, `npm run test:rls` e `npm run build` → todos PASS, sem erro de tipos.
- [ ] **Step 2:** Verificação offline no Chromium (Playwright contra `npm run preview`): registrar água sem rede, recarregar, o total continua; voltar a rede e conferir que a linha chega ao Supabase (Table Editor → `water_logs`) sem duplicar.
- [ ] **Step 3 (parada: pede OK do dono):** merge de `etapa-2-funcoes` na `main` e `git push origin main`; esperar o deploy verde.
- [ ] **Step 4:** Atualizar o `README.md` (função Água, SQL `0002_water.sql` na seção "Configurar o banco", checklist de aceite com "água offline e sincronizada", "ligar e desligar a permissão") e commitar.
- [ ] **Step 5:** O dono testa no celular e reporta; ajustes viram commits antes da próxima fatia.

```bash
git add README.md && git commit -m "README: agua e SQL 0002"
```

---

## Auto-revisão

- **Cobertura:** fatia 0 do desenho — tokens/profundidade/foco (T2), ícones (T2), `Ring`/`EmptyState`/`Skeleton`/`Sheet` (T3), movimento reduzido (T2/T3), aviso offline e fronteira de erro (T4), botão "+" (T8). **Desvio registrado:** `LineChart`/`BarChart` e o item **Corpo** da barra ficam para as fatias de Evolução e Medidas, porque agora seriam código sem tela nem teste. Fatia 1 — anel, atalhos, outra quantidade, lista com desfazer, meta (T9), HOME (T10), permissão Nutrição (T9/T10), tabela, RLS e coluna de meta (T6), regra do dia local (T7). Restrição "Ordem de publicação" e motor que segue adiante (T1, T6, T11).
- **Tipos:** `WaterLog`, `SyncTable 'water_logs'`, `Profile.water_goal_ml`, `parseMl`, `addWater`, `listWater`, `sumMl`, `getWaterGoalMl`, `setWaterGoalMl`, `nutritionEnabled`, `setNutritionConsent`, `formatLiters`, `Ring`, `Sheet`, `EmptyState`, `Icon` aparecem com os mesmos nomes nas tarefas que os consomem.
- **Pontos que dependem do dono:** executar `0002_water.sql` (T6), aprovar o merge/publicação (T11), testar no celular (T11).

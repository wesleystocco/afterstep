# Treino automático, corpo rápido e HOME nova — plano

> Executado em linha (superpowers:executing-plans), TDD em cada tarefa.

**Spec:** `docs/superpowers/specs/2026-12-17-treino-automatico-design.md`

## Restrições globais
- Texto nunca diz "IA" nem "rede neural"; diz "montado a partir das suas respostas".
- Sem promessa de saúde; tipo de físico só ajusta repetições, descanso, séries e exercícios.
- Altura e tipo de físico não aparecem nem sincronizam com Medidas desligada.
- Verde-limão fica; movimento respeita `prefers-reduced-motion`.

## Review Focus
1. Perfil sem as colunas novas no banco: o push do perfil não pode mandar campos nunca preenchidos.
2. Biblioteca sem algum exercício (slug ausente): o plano pula e não quebra.
3. "Usar este plano" com sessão ativa de uma ficha `regras`: a ficha antiga some da lista, a sessão continua (sessão guarda o nome).
4. Casa + 6 dias: não pode repetir o mesmo exercício duas vezes na mesma ficha.
5. Medidas desligada no meio: altura e tipo continuam no aparelho, mas param de viajar.

### Tarefa 1: Dados
- `src/db/types.ts`: `BodyType`, `TrainPlace`; `Profile` ganha `height_cm?`, `body_type?`, `session_minutes?`, `train_place?`.
- `saveProfile` aceita os quatro; `engine.ts` manda `session_minutes`/`train_place` só se definidos e `height_cm`/`body_type` só se definidos e Medidas ligada; o pull guarda os quatro.
- `supabase/migrations/0007_plan_profile.sql` com colunas, checks, grant e `notify pgrst`.
- Privacidade: apagar Medidas zera `height_cm` e `body_type`.
- Testes: engine (campos não definidos não viajam; com Medidas desligada altura não viaja), privacidade.

### Tarefa 2: Regras `src/coach/plan.ts`
- `buildPlan(input: PlanInput, library: Exercise[]): { routines: TemplateRoutine[]; reasons: string[] }`.
- `applyPlan(routines)`: soft delete das fichas `regras`, grava as novas com origem `regras`.
- Testes: divisões por dias, dias da semana, contagem por tempo, casa só peso do corpo/halteres, ajustes por físico, IMC ≥ 30, sem repetição na ficha, slug ausente, `applyPlan` mantém fichas manuais.

### Tarefa 3: Tela `/treino/montar` (`src/coach/PlanBuilder.tsx`, `NeuralNet.tsx`, `plan.css`)
- Passos: perguntas → rede animada (~3 s; reduzir movimento pula) → plano com "Por que assim".
- Testes: fluxo completo grava fichas e volta para Treino; sem Medidas não mostra físico.
- Entradas: botão em Treino, cartão na HOME, onboarding leva para lá.

### Tarefa 4: Corpo rápido (`src/body/QuickBody.tsx`)
- Sheet na tela Corpo: altura e peso com − e +, quatro cartões com silhueta; salva perfil e um registro de peso.
- Testes: salva altura, tipo e peso.

### Tarefa 5: HOME
- Fonte Big Shoulders Display; cartão do treino de hoje alto com arte SVG do grupo muscular; contagem dos números; entrada coreografada.
- Testes existentes da HOME continuam; novo: cartão "Montar meu treino" leva a `/treino/montar`.

### Tarefa 6: Verificação
- `npx vitest run`, `npx tsc -b`, `npm run build`, conferir no navegador a 375 px e 1440 px, subir o ramo.

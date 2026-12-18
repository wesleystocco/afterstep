# AFTERSTEP

App de treino adaptativo, instalável no celular e no computador (PWA), em **beta fechado**. A pessoa treina com fichas que se ajustam sozinhas por regras de treinador, registra água, comida, check-in e medidas, e vê a evolução. Academias usam o mesmo app com a marca delas.

- Site principal: https://afterstep-app.vercel.app (o endereço antigo afterstep-eta.vercel.app continua abrindo o mesmo site)
- Cópia no GitHub Pages: https://wesleystocco.github.io/afterstep/

> Beta: não é aconselhamento médico, nutricional nem de educação física. Termos e Privacidade são provisórios e precisam de revisão jurídica antes de abrir para mais gente.

Documentos que completam este:

| Arquivo | Para quê |
|---|---|
| `docs/VISAO_GERAL.md` | O projeto em uma página, para o dono: onde está, o que faz e o que só ele decide |
| `docs/AUTOMATICO.md` | Roteiro do que foi feito, decisões tomadas sozinho para o dono revisar e o que depende do dono |
| `docs/BASE_TREINADOR.md` | Base de conhecimento que guia as regras do treino |
| `docs/COMERCIAL.md` | O que a versão para academias entrega hoje, planos e preços |
| Perfil → **Como o app funciona** | As mesmas regras explicadas para quem usa o app |

## O que o app faz

**Treino**
- *Montar meu treino*: objetivo (hipertrofia, força, reduzir gordura, condicionamento, saúde), dias, tempo, local e físico viram as fichas da semana, o aeróbico da semana e um "Por que assim". Depois de 4 semanas a HOME sugere refazer.
- *Coach por regras* (`src/coach/rules.ts`): sobe a carga quando todas as séries chegam ao topo com folga (+2,5 kg em barra, máquina e cabo; +1 kg no halter; +1 repetição no peso do corpo), mantém no meio, baixa ~10% depois de duas vezes abaixo do mínimo, volta mais leve depois de 14 dias sem o exercício e mantém a carga se o check-in do dia foi ruim. Cada sugestão traz o motivo ("por quê?").
- Sessão com descanso, vibração e som opcional, recorde na hora, tela acesa e resumo com o desenho do equipamento.
- Fichas à mão, versões mais fáceis e mais difíceis do exercício, histórico de cada exercício.

**Hábitos e evolução**
- Água com esfera 3D, check-in de bem-estar (4 perguntas puláveis), medidas corporais e "corpo rápido" para quem não mede.
- Nutrição: base TACO (143 alimentos) e ~110 comidas e bebidas do dia a dia, bebidas em ml, metas digitadas pela pessoa, avisos do dia ("Seu dia") e *Cardápio de exemplo* montado no aparelho pela meta e pelo orçamento.
- Evolução com gráficos, recordes, conquistas e força relativa; Rewind do mês e do ano, que vira imagem de story.

**Academias** (white label, `src/gym`)
- O aluno entra pelo código ou QR, faz check-in na recepção e escolhe se compartilha os treinos.
- O professor atende os alunos que compartilham (um professor por aluno por dia) e envia fichas e cardápios de exemplo.
- O dono vê números agregados, vagas e horários de pico, troca nome, logo e paleta, e imprime o QR.
- O administrador do app cria a academia e gera o convite do dono.

## Quem vê o quê

| Dado | A pessoa | Professor | Dono da academia | Admin do app |
|---|---|---|---|---|
| Treinos (data, ficha, séries, maior carga) | sim | só se a pessoa ligou "Compartilhar meus treinos com professores" | não | não |
| Medidas, nutrição, água, check-in | sim | não | não | não |
| Nome, foto, datas e contagens | sim | sim, dos alunos da academia | sim | e-mail e contagens |

Quem barra é o banco (RLS e funções `security definer`), não só a tela. `npm run test:rls` confere isso contra o Supabase real.

## Como funciona por dentro

- **Local primeiro:** tudo grava no IndexedDB (Dexie, `src/db`). A tela nunca espera a rede; o treino funciona no modo avião.
- **Sincronização** (`src/sync`): cada linha tem `dirty`. O app envia o que mudou e puxa por cursor (`server_seq`). Conflito: vence a edição mais recente (`updated_at`). Exclusão é lógica (`deleted_at`). Sincroniza ao abrir, depois de cada registro e ao voltar a internet; se falhar, tenta de novo sozinho (15 s, 30 s, 1 min... até 5 min). Tabela ou coluna que o servidor ainda não tem fica "aguardando" sem travar o resto.
- **Permissões:** dados de saúde, medidas e nutrição só gravam e sincronizam com a permissão ligada (`src/privacy`).
- **Contas:** Supabase Auth com convite obrigatório (checado também por gatilho no banco). `profiles.role` é `user` ou `admin`; o papel na academia (aluno, professor, dono) fica em `gym_members`.
- **Telas sob demanda:** só entrada, cadastro e HOME vêm no primeiro carregamento; o resto baixa em segundo plano (`src/routes.tsx`).

### Mapa das pastas

| Pasta | O que tem |
|---|---|
| `src/auth` | Entrar, cadastro com convite, sessão |
| `src/home` | HOME e seus cartões |
| `src/train`, `src/session` | Fichas, sessão de treino, resumo |
| `src/coach` | Regras de carga, Montar meu treino, aeróbico, variações |
| `src/exercises` | Biblioteca e busca de exercícios |
| `src/water`, `src/checkin`, `src/body` | Água, check-in, medidas e corpo rápido |
| `src/nutrition` | Refeições, base de alimentos, avisos do dia, cardápio de exemplo |
| `src/evolution`, `src/rewind` | Gráficos, conquistas, Rewind |
| `src/gym` | Academia: aluno, professor, dono, admin de academias |
| `src/profile`, `src/privacy` | Perfil, ajuda, consentimento, permissões, exportar e apagar |
| `src/admin` | Painel do administrador do app |
| `src/sync`, `src/db` | Banco local e sincronização |
| `src/ui`, `src/fx`, `src/styles` | Componentes, animações, cores e fontes |
| `supabase/migrations` | SQL do banco, de 0001 a 0012 |
| `tests/rls` | Testes de segurança contra o Supabase real |
| `scripts` | Gerar `supabase/TUDO.sql`, importar a TACO |

## Como rodar

```bash
npm install
npm run dev        # http://localhost:5173/afterstep/
npm test           # testes unitários (Vitest)
npm run build      # confere tipos e gera dist/ com o service worker
npm run preview    # serve o build em http://localhost:4173/afterstep/
```

Requisitos: Node 22 ou mais novo. O `.env` tem só o endereço do Supabase e a chave `publishable`, que são públicos por desenho. **Nunca** ponha a chave `service_role`/secreta nem a senha do banco no repositório.

## Banco de dados

O jeito mais simples é rodar o arquivo único:

1. `node scripts/full-sql.mjs` gera `supabase/TUDO.sql` com as migrações 0001 a 0012 na ordem e uma conferência no fim.
2. No Supabase, **SQL Editor** → cole o `TUDO.sql` → **Run**. Pode rodar de novo sem erro; a última consulta lista cada item como `ok`.
3. **Authentication → Sign in / Providers → Email:** *Confirm email* desligado e senha mínima de 8 caracteres.
4. Crie o seu convite (invente o código e **não o publique**): `insert into invites(code, max_uses) values ('SEU-CODIGO', 50);`
5. Para virar administrador depois de criar a conta pelo app:

   ```sql
   update profiles set role = 'admin'
    where id = (select id from auth.users where email = 'EMAIL-DA-PESSOA');
   ```

Rode o SQL **antes** de publicar uma versão do app que dependa dele.

### Testes de segurança (RLS)

Rodam contra o Supabase real e criam contas descartáveis (gastam usos do convite de teste).

1. Crie `.env.test.local` (está no `.gitignore`) com `TEST_INVITE_CODE=<convite com usos sobrando>`.
2. `npm run test:rls`. Sem o arquivo, os testes são pulados.

## Publicação

- **GitHub Pages:** cada push na `main` roda testes, build e publica (`.github/workflows/deploy.yml`).
- **Vercel:** hoje é publicado pela linha de comando: `VERCEL=1 npm run build` (o site fica na raiz), conferir que `dist` não tem `service_role`, copiar `dist` para uma pasta `afterstep` e rodar `vercel deploy --prod --yes` dentro dela. Para publicar sozinho a cada push, ligue o repositório em vercel.com/new (passo a passo em `docs/AUTOMATICO.md`).
- O trabalho novo fica no ramo `etapa-4-progressao` e só entra na `main` com o OK do dono.

## Administração

- **Convites:** Perfil → Painel de administrador → Convites → quantidade de usos → Criar convite. *Revogar* corta o acesso.
- **Academias:** Painel de administrador → Academias → criar com o plano. Sai um convite de dono de 1 uso; o dono cria os convites de professor e de aluno.
- O painel nunca mostra treinos, medidas nem nutrição. Excluir uma conta pede o e-mail digitado e apaga tudo dela.
- **Senha esquecida** (ainda não há "Esqueci a senha" no app): no SQL Editor do Supabase, defina uma senha provisória e passe para a pessoa por um canal privado:

  ```sql
  update auth.users set encrypted_password = extensions.crypt('SENHA-PROVISORIA', extensions.gen_salt('bf'))
   where email = 'EMAIL-DA-PESSOA';
  ```

## Instalar no celular

- **Android (Chrome):** abra o endereço e toque em **Instalar app**.
- **iPhone (Safari):** **Compartilhar** → **Adicionar à Tela de Início**. Só dá para instalar pelo Safari.

## Limites conhecidos

- Offline só entra quem já entrou antes naquele aparelho; cadastro, primeiro login e os painéis exigem internet.
- Limpar os dados do navegador apaga o que ainda não sincronizou. O app avisa antes de sair da conta com itens pendentes.
- O iOS pode apagar dados de sites sem uso por muito tempo; instalar na Tela de Início reduz o risco.
- Não existe "Esqueci a senha" ainda: o e-mail padrão do Supabase só entrega para a equipe do projeto, então o fluxo precisa de um SMTP próprio antes.
- Passos de carga, 14 dias de pausa, percentuais de peso do corpo e limites dos avisos de nutrição são provisórios, para um profissional revisar.
- Fotos de progresso ainda não existem.

## Créditos

- Alimentos: **Tabela Brasileira de Composição de Alimentos (TACO), 4ª edição, NEPA/UNICAMP, 2011**, extraídos do PDF oficial por `scripts/import-taco.mjs`, que confere cada linha. Itens fora da TACO (cervejas, pizza, lanches) são médias de rótulos, marcadas no app como estimativa.
- Ícones: [Phosphor](https://phosphoricons.com) (MIT). Fotos: Unsplash, licença gratuita (créditos no Perfil).

# AFTERSTEP

App web instalável (PWA) de treino adaptativo, em **beta fechado**. Funciona no navegador do computador, do Android e do iPhone, guarda os dados no próprio aparelho e sincroniza com a conta quando há internet.

> Beta: não é aconselhamento médico nem profissional. Os textos de Termos e Privacidade são provisórios e precisam de revisão jurídica antes de abrir para mais pessoas.

## O que a etapa 1 entrega

- Conta por convite (e-mail e senha), com consentimento e aviso de beta.
- Fichas iniciais por objetivo (modelo por regras), criar, editar e excluir fichas, biblioteca de exercícios com busca.
- Treino completo: séries com carga e repetições (vírgula decimal), descanso, encerrar, pausar, descartar, resumo com recordes.
- Coach por regras (dupla progressão), sempre explicando o motivo da sugestão.
- Funciona sem internet e sincroniza ao voltar (primeiro o aparelho, depois o servidor).
- Perfil, sair da conta com aviso de itens pendentes e painel de administrador (usuários, convites, exercícios).

Também estão disponíveis água, check-in, medidas corporais e evolução. Nutrição e a área completa de privacidade continuam planejadas para as próximas fatias.

## Como funciona (resumo)

- **Local primeiro:** tudo é gravado no IndexedDB (Dexie). A tela nunca espera a rede.
- **Sincronização:** cada linha tem `dirty`. O servidor (Supabase/Postgres) carimba `server_seq`; o aparelho puxa por cursor e envia só o que mudou. Conflito: vence a edição mais recente (`updated_at`). Exclusão é lógica (`deleted_at`).
- **Contas:** Supabase Auth. O cadastro exige um convite válido (checado também por gatilho no banco). Papéis em `profiles.role` (`user` ou `admin`); contas desativadas ficam bloqueadas no login.
- **Segurança:** todas as tabelas têm RLS por `user_id`. A chave `publishable` do Supabase é pública por desenho e está em `.env`. **Nunca** coloque a chave `service_role`/secreta nem a senha do banco no repositório.

## Como rodar

```bash
npm install
npm run dev        # http://localhost:5173/afterstep/
npm test           # testes unitários (Vitest)
npm run build      # confere tipos e gera dist/ com o service worker
npm run preview    # serve o build em http://localhost:4173/afterstep/
```

Requisitos: Node 22 ou mais novo.

## Configurar o banco (uma vez)

1. No Supabase, abra **SQL Editor** e execute o arquivo `supabase/migrations/0001_init.sql`.
2. Crie o seu convite (troque pelo código que você inventar; **não o publique**):

   ```sql
   insert into invites(code, max_uses) values ('SEU-CODIGO', 50);
   ```

3. **Authentication → Sign in / Providers → Email:** desligue *Confirm email* e use senha mínima de 8 caracteres.
4. **Água (etapa 2):** execute também `supabase/migrations/0002_water.sql` (pode rodar mais de uma vez sem erro). Execute **antes** de publicar a versão do app com água; sem isso o treino continua sincronizando e só a água fica pendente neste aparelho.
5. **Check-in (etapa 2):** execute `supabase/migrations/0003_checkin.sql` do mesmo jeito, **antes** de publicar a versão com check-in.
6. **Medidas corporais (etapa 2):** execute `supabase/migrations/0004_body_measurements.sql` antes de publicar a versão com a tela Corpo.
7. **Nutrição (etapa 2):** execute `supabase/migrations/0005_nutrition.sql` e depois `supabase/migrations/0006_foods_taco.sql` (a base de alimentos), **antes** de publicar a versão com Nutrição. Depois rode `npm run test:rls`.
8. **Montar meu treino e corpo rápido (etapa 3):** execute `supabase/migrations/0007_plan_profile.sql` (altura, tipo de físico, tempo e local do treino no perfil) antes de publicar essa versão. Depois rode `npm run test:rls`.

## Como testar o banco (RLS)

Os testes de segurança rodam contra o Supabase real e criam contas descartáveis.

1. Crie o arquivo `.env.test.local` (ele está no `.gitignore`) com `TEST_INVITE_CODE=<um convite com usos sobrando>`.
2. `npm run test:rls` — os testes cobrem isolamento e validações das tabelas sincronizadas. Sem o arquivo, eles são ignorados.

## Como convidar pessoas

Entre como administrador → Perfil → **Painel de administrador** → **Convites** → informe quantas pessoas podem usar → **Criar convite**. Envie o código e o link do app. Para cortar o acesso, **Revogar**.

## Como promover um administrador

Primeiro a pessoa cria a conta pelo app com um convite. Depois, no SQL Editor do Supabase:

```sql
update profiles set role = 'admin'
 where id = (select id from auth.users where email = 'EMAIL-DA-PESSOA');
```

Recarregue o app: o link do painel aparece em Perfil. O painel **nunca** mostra treinos nem medidas das pessoas. Excluir uma conta pede para digitar o e-mail e apaga todos os dados dela.

## Publicação

O GitHub Pages publica a branch `main` pelo workflow `.github/workflows/deploy.yml` (testes, build e deploy). Endereço: `https://wesleystocco.github.io/afterstep/`.

## Instalar no celular

- **Android (Chrome):** abra o endereço e toque em **Instalar app**.
- **iPhone (Safari):** abra o endereço, toque em **Compartilhar** e depois em **Adicionar à Tela de Início**. No iPhone o app precisa ser aberto pelo Safari para instalar.

## Limites conhecidos

- Offline, só dá para entrar com uma conta que já entrou antes naquele aparelho; criar conta, entrar pela primeira vez e o painel de administrador exigem internet.
- Limpar os dados do navegador ou desinstalar o app apaga o que ainda não foi sincronizado. Por isso o app avisa antes de sair da conta com itens pendentes.
- O iOS pode apagar dados de sites que ficam muito tempo sem uso; instalar o app na Tela de Início reduz esse risco.
- O incremento de carga do Coach (2,5 kg) é provisório.
- O puxar de dados usa cursor por `server_seq`; duas transações simultâneas da mesma conta podem, em caso raro, atrasar uma linha até a próxima edição dela.
- O pacote principal passa de 500 kB (aviso do build); sem divisão de código ainda.
- Contraste de cores ainda não medido; nome AFTERSTEP ainda sem busca de marcas.

## Água

O atalho **+** da barra (ou a tela *Água*) registra água offline; o total do dia usa a data local do aparelho. A meta diária (padrão 2,5 L) e os registros sincronizam com a conta. A função pertence à permissão **Nutrição**: desligada, o cartão some da HOME e a tela pede para ativar antes de registrar nada.

## Check-in

Quatro perguntas puláveis (sono, energia, dor muscular, humor), uma vez por dia; refazer no mesmo dia atualiza a mesma linha, mesmo vindo de outro aparelho (o id é calculado a partir da conta e do dia). Sono ruim, energia baixa ou dor forte fazem o Coach sugerir **manter a carga de hoje**, com o motivo escrito; ele nunca reduz sozinho e o texto diz que não é avaliação de saúde. O cartão aparece na HOME até ser feito ou pulado ("Pular hoje" fica só neste aparelho e não grava resposta). Pertence a **Dados de saúde**; o administrador não vê check-ins.

## Evolução

Períodos 4 semanas, 3 meses, 1 ano e Tudo. Carga máxima por exercício (escolha o exercício) em gráfico de linha, séries por semana, recordes da semana (passar a melhor carga anterior; a primeira vez não conta), consistência (treinos no período e os dias treinados das últimas 4 semanas) e tendência do peso quando há medidas autorizadas. Tudo calculado no aparelho a partir dos dados salvos, sem tabela nova.

## Medidas corporais

Registre o peso e, opcionalmente, percentual de gordura (com origem BIA), cintura, braço direito e coxa direita. O histórico pode ser editado e excluído; os dados ficam no aparelho e sincronizam apenas com a permissão **Medidas corporais** ligada. O gráfico de peso aparece em Evolução.

## Nutrição

Refeições do dia (café, almoço, lanche, jantar) com seletor de semana, calorias consumidas e quanto falta, proteína, carboidratos e gorduras. A busca procura na base de alimentos e mostra os recentes; a porção é em gramas e dá para criar um alimento à mão. Cada registro guarda uma cópia dos valores, então mudar a base não altera o que já foi registrado. As **metas são digitadas pela pessoa**: o botão Sugerir só faz uma estimativa (proteína 1,8 g por kg com o peso de Medidas, gorduras 25% das calorias, o resto em carboidratos) e diz que não é orientação nutricional. Usa a permissão **Nutrição** (a mesma da água).

A base tem 143 alimentos comuns da **Tabela Brasileira de Composição de Alimentos (TACO), 4ª edição, NEPA/UNICAMP, 2011**, extraídos do PDF oficial por `scripts/import-taco.mjs` (sem digitar valores de memória). O script confere cada linha (soma da composição perto de 100 g e calorias batendo com kJ) e deixa de fora o que não passa. Para gerar de novo: `pdftotext -enc UTF-8 -table taco.pdf taco.txt` e `node scripts/import-taco.mjs taco.txt`.

## Privacidade

Perfil → Privacidade e permissões. Seis permissões: Dados de saúde (check-ins), Medidas corporais, Nutrição (água e refeições), Fotos de progresso (indisponível nesta versão), Aprendizado do app e Estatísticas de uso. Desligar corta o uso na hora (some da barra, da HOME e do +, para de gravar e de sincronizar) e não apaga nada. Apagar é separado, por categoria, com confirmação. Também: exportar meus dados (arquivo JSON no aparelho), apagar o que o app aprendeu (sugestões aceitas do Coach) e excluir a conta (pede o e-mail digitado). Consentimentos antigos não tinham Dados de saúde: o check-in fica desligado até a pessoa ligar.

## Animações e 3D

- **Esfera de água 3D** (Three.js, carregada só na tela Água): o nível segue a meta, arrastar o dedo inclina a água, tocar faz respingar e cada registro balança a superfície. Sem WebGL ou com *movimento reduzido* aparece o anel simples.
- **Motion** (carregado sob demanda): pílula da barra que desliza entre abas, painel inferior que se arrasta para fechar.
- Cartão do treino inclina em 3D com o dedo/mouse; botão principal com brilho pulsante; números que rolam; partículas e vibração curta (Android) ao registrar água e ao bater a meta.
- **Luz ambiente**: manchas de luz no fundo que se movem devagar e mudam de cor por área (verde no início e treino, ciano na água, violeta no perfil); no computador uma luz segue o mouse. Cartões coloridos “vazam” a luz para o fundo e respiram.
- **Ícones** da família [Phosphor](https://phosphoricons.com) (MIT); o ícone da aba ativa usa o peso *duotone*.
- Tudo respeita *prefers-reduced-motion* (nos testes ele fica ligado).

## No computador

A partir de 960 px de largura a barra vira lateral (marca, botão Adicionar e rótulos) e as telas usam grade: na Home o treino de hoje, água, coach, **sua semana** e **últimos treinos** lado a lado; na Água a esfera fica à esquerda e a lista à direita; as fichas viram cartões em grade. Painéis abrem no centro.

## Checklist de aceite da etapa 1

Rodar no site publicado, em **iPhone (Safari e instalado)**, **Android** e **computador**. Anote o resultado de cada item.

| # | Verificação | iPhone | Android | Computador |
|---|---|---|---|---|
| 1 | Cadastro com convite válido funciona; convite inválido é recusado com a mensagem certa | | | |
| 2 | Consentimento: opcionais desligados; sem aceitar não avança | | | |
| 3 | Fichas iniciais aparecem; criar, editar e excluir ficha | | | |
| 4 | Treino completo **em modo avião**: iniciar, 4 séries, encerrar, resumo | | | |
| 5 | Reabrir online: indicador vai a "Sincronizado" e as linhas aparecem no Supabase (`set_logs`); nenhuma duplicada | | | |
| 6 | Dois aparelhos com a mesma conta: ficha editada em um aparece no outro após sincronizar | | | |
| 7 | Sair da conta com pendências offline pede confirmação | | | |
| 8 | Administrador: criar convite, desativar (login falha com "Conta desativada"), reativar, excluir; usuário comum não acessa `/admin` | | | |
| 9 | No Table Editor, confirmar que o painel de administrador não expõe treinos | | | |
| 10 | Água em modo avião: registrar +250 ml, recarregar, o total continua; ao voltar a rede a linha chega em `water_logs` sem duplicar | | | |
| 11 | Permissão Nutrição: desligada, a HOME não mostra Água e `/agua` pede para ativar; ligar e desligar persiste ao recarregar | | | |
| 12 | Check-in: responder só sono Ruim, a HOME tira o cartão e o Coach diz manter a carga; refazer no celular e no computador no mesmo dia deixa uma linha só em `check_ins` | | | |
| 13 | Medidas: registrar, editar e excluir; permissão desligada oculta Corpo e pausa sua sincronização | | | |
| 14 | Evolução: medidas autorizadas aparecem no gráfico de peso, inclusive sem treinos registrados | | | |

Já verificado durante o desenvolvimento: 263 testes unitários e 21 testes de RLS passando; build sem erro de tipos; service worker registra e faz pré-cache. A validação final em iPhone e Android ainda precisa ser feita manualmente.

# Continuação automática do AFTERSTEP

Este arquivo é o roteiro das rodadas automáticas (tarefa agendada no app do Claude).
Cada rodada faz **um item**, do primeiro que estiver sem `[x]`, verifica tudo, marca o item e escreve uma linha no Registro.

## Regras de toda rodada

- Ramo de trabalho: `etapa-4-progressao` (criado a partir de `etapa-3-treino-automatico`). Nunca trabalhar direto na `main`.
- Teste primeiro (TDD): escrever o teste, ver falhar, implementar, ver passar.
- Antes de subir: `npx vitest run`, `npx tsc -b` e `npm run build` sem erro. Se algo falhar e não der para resolver, **não subir**: anotar no Registro e parar.
- Commits terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Textos do app em português do Brasil, frases curtas.
- Nunca chamar o plano de "IA" ou "rede neural" no texto do app. Nada de promessa de saúde ("queima", "emagrece"). Nunca prescrever dieta.
- Nunca coletar dados novos de saúde (doenças, remédios, dor detalhada, gestação): depende da revisão jurídica.
- Nunca baixar fotos ou outros arquivos novos. Nunca pôr chaves, senhas ou o código de convite no repositório.
- A paleta é verde-limão sobre escuro, fonte de cartaz só em títulos de destaque.

## Roteiro

1. [x] **Publicar o que está pronto.** Rodar `npm run test:rls`.
   - Se passar inteiro: juntar `etapa-2-nutricao` na `main`, depois `etapa-3-treino-automatico` na `main`, rodar a suíte inteira na `main` e dar push (o site publica sozinho).
   - Se falhar ou for pulado: não juntar nada, anotar o motivo no Registro e seguir para o item 2 (este item volta a ser tentado na próxima rodada, antes do item escolhido).
2. [x] **Baixar a carga quando não está dando.** Em `src/coach/rules.ts`, `suggestNext` passa a aceitar as duas últimas vezes do exercício. Se nas duas a pessoa ficou abaixo de `repsMin` em alguma série com RIR 0 (ou sem RIR), sugerir reduzir cerca de 10% da carga, arredondada para o incremento do equipamento, nunca abaixo de zero, com `reason: 'reduce'`. Texto: "Baixe para X kg e capriche na técnica". O check-in continua só podendo manter, nunca subir.
3. [x] **Incremento pelo equipamento.** Barra, máquina e cabo: +2,5 kg. Halter/halteres: +1 kg. Peso do corpo: em vez de carga, +1 repetição até `repsMax + 4`, depois sugerir a versão mais difícil (item 4). Testes para cada caso.
4. [x] **Versão mais fácil ou mais difícil do exercício.** Um mapa simples em `src/coach/variations.ts` só com exercícios que já existem na biblioteca (ex.: Barra fixa ↔ Puxada frontal; Flexão ↔ Supino na máquina; Agachamento livre ↔ Leg press; Agachamento búlgaro ↔ Afundo). Na sessão, quando a sugestão for `reduce` duas vezes seguidas, mostrar "Trocar por uma versão mais fácil" que troca o exercício só naquela ficha, com confirmação.
5. [x] **Reavaliar a cada 4 semanas.** Na HOME, quando as fichas de origem `regras` tiverem 28 dias ou mais, mostrar um cartão "4 semanas de plano: quer refazer Montar meu treino?" que leva a `/treino/montar`. Some ao montar de novo ou ao dispensar.
6. [x] **Acabamento visual.** Evolução, Água e Nutrição com a mesma linguagem da HOME nova (números grandes na fonte de cartaz, uma entrada animada só, respeitando movimento reduzido). Conferir no navegador em 375 px e 1440 px.
7. [x] **Força como segundo objetivo.** Em `src/coach/plan.ts`, quando `preferences.secondary_goal` for `forca` e o objetivo principal não for, o primeiro exercício de cada ficha fica em 5 a 8 repetições com descanso de 150 s; linha em Por que assim: "Força como segundo objetivo: o primeiro exercício de cada ficha fica pesado, 5 a 8 repetições." `buildPlan` passa a receber as preferências (PlanBuilder já as carrega). Teste em plan.test.ts.
8. [x] **Som no fim do descanso (opcional).** Chave no Perfil "Som no fim do descanso", guardada só no aparelho (`setMeta`), desligada por padrão. Quando ligada, no mesmo ponto em que hoje vibra (`haptic('warn')` em SessionScreen), tocar um bipe curto gerado com Web Audio (OscillatorNode, sem arquivo novo). Teste com AudioContext falso.
9. [x] **Passada de acessibilidade nas telas novas.** Cadastro em dois passos, preferências no Perfil, Aeróbico da semana, Quando parar: foco visível no teclado, ordem de tab, nomes acessíveis, contraste do texto cinza sobre os fundos ciano e laranja (mínimo 4,5:1). Corrigir o que faltar, com teste quando for comportamento.
10. [x] **Conferir no desktop (1440 px).** Cadastro, Perfil, Montar meu treino e HOME com as partes novas. Ajustar só o que quebrar ou ficar estranho; anotar no Registro o que viu.

11. [x] **Rewind: tela de recordes do mês.** Em `src/rewind/rewind.ts`, contar as séries do mês que bateram a melhor marca anterior do exercício (usar `better` de `session/summary.ts`) e o maior salto de carga ("Supino reto: de 60 para 70 kg"). Nova tela entre o exercício do mês e a região. Teste em rewind.test.ts.
12. [x] **Rewind: compartilhar como imagem.** Desenhar o resumo num `canvas` 1080×1920 (fundo escuro, números na fonte de cartaz, cores da tela) e compartilhar o PNG com `navigator.share({ files })`; sem suporte, cair no texto como hoje. Nada de arquivo baixado da internet.
13. [x] **Coach: "por que essa sugestão?".** Na sessão, tocar na dica da carga abre uma linha explicando a regra usada (ex.: "Você fez 10 repetições nas duas últimas vezes: hora de subir 2,5 kg"). Texto vindo de `suggestNext` (campo novo `why`), com teste para cada motivo.
14. [x] **Hierarquia da HOME.** Hoje são muitos cartões do mesmo peso. Ordem proposta: treino de hoje, Rewind (só na primeira semana do mês ou com 4+ treinos), coach, check-in, água/corpo/nutrição em uma linha compacta, últimos treinos. Conferir em 375 px e 1440 px.

**Vercel no ar:** https://afterstep-app.vercel.app (desde 18/12; o antigo afterstep-eta.vercel.app continua valendo) (projeto "afterstep", time wes). Publicado em 17/12/2026 pela CLI já logada no PC: `VERCEL=1 npm run build`, copiar `dist` para uma pasta chamada `afterstep` e rodar `vercel deploy --prod --yes` dentro dela (sobe só o site pronto, sem código nem .env). Não atualiza sozinho: só republica assim ou depois que o dono ligar o GitHub na Vercel.

15. [x] **Coach: volta depois de pausa.** Se o último treino do exercício foi há 14+ dias, a sugestão baixa ~10% (passo do equipamento) com motivo próprio ("Faz 3 semanas: volte com 55 kg e suba de novo"). Regra em `src/coach/rules.ts` (data da última vez vem de `recentPerformances`), com teste para 13 e 14 dias.
16. [x] **Rewind do ano.** Em dezembro (a partir do dia 15) e na primeira semana de janeiro, um card "Seu 2026" leva a `#/rewind/ano` com as mesmas telas somando o ano: treinos, repetições, kg, exercício do ano, mês mais forte e recordes. Reusar `buildRewind` com um intervalo de datas em vez de um mês.
17. [x] **Conquistas em Evolução.** Selos simples calculados no aparelho: primeiro treino, 10/50/100 treinos, 4 semanas seguidas (`weekStreak`), primeiro recorde, 1× o peso do corpo em algum exercício (`relativeText`). Grade de selos com os ainda bloqueados em cinza. Nada novo coletado.
18. [x] **Academias (white label).** Aluno entra por código ou QR, faz check-in, escolhe compartilhar treinos; professor vê quem compartilha e envia ficha; dono tem painel com números agregados, marca própria e QR da recepção; admin cria academia com plano. SQL 0009. Ver docs/COMERCIAL.md.
19. [x] **Resumo do mês para o dono.** Card "Dezembro na Academia X" na HOME de quem é dono, com engajamento e horário de pico do mês (reusa `gymOverview(30)`, nada novo no servidor). Só aparece online e só para o dono.
20. [x] **Painel do dono no computador.** A partir de 1024 px, números à esquerda e gráficos à direita; lista de alunos em tabela. Conferir em 1440 px. Nada novo no servidor.
21. [x] **QR para imprimir.** Folha A4 com logo e nome da academia grandes, o QR no centro e "Aponte a câmera do celular"; hoje a impressão só esconde o resto da tela.
22. [x] **Acessibilidade das telas de academia.** Navegar por teclado no painel, na área do professor e no check-in; foco visível, abas com setas (padrão de tablist) e testes.
23. [x] **Papéis separados.** Admin do app cria a academia e recebe o convite do dono (1 uso). O dono administra só a dele e nunca cria academia; cria convites de professor e de aluno com quantidade de usos. Professor cria só convite de aluno. Migração `0011_gym_roles.sql`.
24. [x] **Um professor por aluno por dia.** "Atender hoje" na área do professor; mandar ficha também prende o aluno. Outro professor vê "Fulano está atendendo hoje". O aluno vê "Seu professor hoje" na tela da academia.
25. [x] **Fotos e perfil do professor.** Foto para todo mundo (aluno, professor, dono), reduzida no aparelho para 256 px. Professor edita apresentação (até 280 letras) e CREF no Perfil.
26. [x] **Marca da academia.** O dono troca o nome, envia a logo e escolhe uma de 8 paletas prontas (cor principal + destaque), com prévia ao vivo.
27. [x] **Desenho do equipamento.** Resumo "Bom trabalho", treino de hoje e cada ficha mostram o desenho em traço do equipamento mais usado (barra, halteres, polia, máquina, peso do corpo, kettlebell, anilha) no lugar do quadrado colorido.
28. [x] **Rewind: resumo final em imagem.** O último slide junta o mês inteiro; baixa como story (1080×1920) ou PNG quadrado (1080×1080). Não compartilha mais texto.

29. [x] **Comida e bebida do dia a dia.** Cerca de 110 itens comuns (cervejas, refrigerantes, sucos de caixinha, destilados, pizza, lanches, salgados, doces, pratos feitos) com porções prontas (lata, long neck, fatia, unidade). Bebidas registradas em ml. Migração `0012_nutrition_ml_menus.sql`.
30. [x] **Seu dia em Nutrição.** Avisos pela meta e pelo objetivo: passou da meta, média da semana acima, açúcar em bebidas (limite de 50 g da OMS), álcool, frituras e ultraprocessados, pouca proteína, água abaixo da meta, dias sem treinar. O texto muda para quem quer emagrecer. A HOME mostra quanto passou da meta.
31. [x] **Cardápio de exemplo.** Montado no aparelho por regras, a partir da meta de calorias e proteína, do orçamento (até R$ 20, até R$ 40, sem limite) e do que a pessoa não come (carne, peixe, leite, ovo). Registra uma refeição inteira com um toque. Professor monta e envia para o aluno (tabela `meal_plans`, o dono não vê).
32. [x] **Tela de entrar refeita.** Foto e marca grandes com um degrau verde que se desenha uma vez; formulário numa folha; botão de mostrar a senha; no computador, foto à esquerda e formulário à direita.
33. [x] **Hierarquia no computador e no celular.** Perfil para em 860 px no computador; aviso de nenhuma ficha ocupa a linha; atalho do cardápio ao lado da água.
34. [x] **Como o app funciona.** Tela em Perfil que explica, com os números reais, como a carga muda, Montar meu treino, sem internet, nutrição, quem vê o quê na academia e seus dados.
35. [x] **Primeiro uso sem engano.** Sem ficha, HOME e Treino não mostram "Dia de descanso" nem a semana de folgas; fichas sem dia pedem para escolher uma; "0 de 0 treinos" virou "Nenhum dia marcado" ou "2 treinos feitos".
36. [x] **Sincronização insiste sozinha.** Depois de uma falha, tenta de novo em 15 s, 30 s, 1 min... até 5 min, e o selo avisa.
37. [x] **Documentos em dia.** README refeito (o que o app faz, quem vê o quê, mapa das pastas, banco, publicação, limites), COMERCIAL e Política de privacidade com o que professor e dono veem.
38. [x] **Versão nova sem tela quebrada.** Se o app foi atualizado enquanto estava aberto, ele recarrega sozinho uma vez; se ainda falhar, a tela diz "Saiu uma versão nova do app" com o botão de recarregar.
39. [x] **Login mais claro.** Mensagens para muitas tentativas seguidas e e-mail incompleto; depois de senha errada, diz a quem pedir ajuda (ainda não há "Esqueci a senha").
40. [x] **Repetir de ontem** na Nutrição: refeição vazia hoje e com itens ontem ganha um botão que copia tudo, com ml e valores.
41. [x] **Explicações no lugar certo.** O Coach na HOME leva a "como funciona" (ajuda já aberta em Como a carga muda) e diz que a sessão já abre com a carga sugerida; a sessão explica Repetições de sobra (RIR) em uma linha.
42. [x] **Correções visuais.** Selos pequenos (regras, do professor, por quê?, BIA) voltaram a ser pílula: a classe das conquistas vazava para o app todo; um teste impede que volte. "Treino B" aparece como B na faixa da semana, não "Trei B".
43. [x] **Sincronização parada fica parada.** Ao sair da conta, uma sincronização que estava começando ainda falava com o servidor; agora confere de novo depois de cada espera.
44. [x] **docs/VISAO_GERAL.md**: o projeto em uma página para o dono (onde está, o que faz, como confiro, o que só você decide).
45. [x] **Corpo no computador**: o card Seu físico ganhou largura própria na grade e não sai mais da caixa; um teste exige largura para todo bloco da grade.
46. [x] **Bonequinho dos músculos** refeito: frente e costas lado a lado, proporção de corpo de verdade, músculo do dia aceso.
47. [x] **App mais leve**: animações que ficam rodando só mexem em posição e transparência (nada de redesenhar a tela inteira); luzes do fundo paradas; um teste impede que voltem.
48. [x] **Painel do admin**: resumo no topo (contas, novas e ativas na semana, treinos, academias), busca de conta por e-mail, erros em português com Tentar de novo, academias na cor delas com vagas, professores, alunos e check-ins; o admin edita nome, cores e logo de qualquer academia (SQL 0013).
49. [x] **80 alimentos básicos** a mais na Nutrição (frutas, verduras, grãos, iogurte grego, cortes de carne, pratos de casa, temperos e suplementos); na busca, o comum vem primeiro.
50. [x] **Peso do dia**: a HOME pergunta o peso de hoje (dá para desligar) e o Corpo mostra o gráfico de 7, 30, 90 dias ou tudo, com quanto subiu ou desceu.
51. [x] **Fotos no Treino**: cartão de hoje, miniaturas das fichas e topo da ficha, com as fotos que o app já tinha.
52. [x] **Ver como fazer**: em cada exercício (ficha e treino), um toque abre vídeos do exercício.

## Precisa do dono (não fazer sozinho)

- Feito em 18/12: SQL 0014 (Sobre você, 87 exercícios e o sexo do Wesley e da Maria Laura) rodado pelo dono, pelo arquivo `supabase/RODAR_AGORA.sql` (TUDO.sql mais a marcação de sexo; arquivo local, fora do git).
- **Fotos de mulheres treinando:** precisam de uma permissão nova para baixar (nome, autor, tamanho e licença de cada uma).
- **SQL 0013 (admin edita academias):** colar `supabase/TUDO.sql` (ou só `supabase/migrations/0013_admin_gyms.sql`) no SQL Editor do Supabase e rodar. Sem ele o painel funciona como antes e, ao salvar a marca de outra academia, avisa que falta rodar o SQL.
- **Vídeos dentro do app:** não baixei nenhum. O banco aberto de exercícios mais usado (free-exercise-db) tem licença de domínio público no código, mas a das imagens está em dúvida (issue #12 do projeto). Para ter vídeos no próprio app: gravar os seus, pagar um banco licenciado, ou eu procuro fonte com licença clara e peço seu OK com nome, tamanho e licença antes de baixar.
- **Esqueci a senha:** não existe ainda. O e-mail padrão do Supabase só entrega para quem é da equipe do projeto; antes de fazer o fluxo, é preciso um SMTP próprio (Resend, Brevo ou similar) configurado em Authentication → Emails e o endereço do site em URL Configuration.
- Feito em 18/12: SQL 0012 rodado pelo dono; `npm run test:rls` 31/31 (inclui o cardápio: quem está fora da academia não manda nem lê).

- Feito em 18/12: `supabase/TUDO.sql` (0001 a 0011) rodado no Supabase, 94 itens ok; `npm run test:rls` 30/30.
- Feito em 18/12, com o OK do dono: `etapa-4-progressao` juntada na `main` duas vezes (09h e, com o bloco de nutrição, à tarde). Daqui em diante, juntar na `main` de novo só com o OK do dono.
- Criar a primeira academia em Admin → Academias (depois do SQL). Antes de vender: contrato com a academia como controladora e a plataforma como operadora dos dados, revisado por advogado.
- Revisão jurídica antes de qualquer triagem de saúde (PAR-Q+) ou dado de saúde novo.
- Mudar a regra do físico no plano (hoje "gordura acumulada" ou IMC a partir de 30 muda repetições e descanso). O documento de referência sugere não usar biotipo nem peso como regra; decidir com o dono.
- Semana leve (deload) a cada tantas semanas: o texto base cita, mas muda o plano de todo mundo; decidir antes.
- Marcar o aeróbico como feito precisa de tabela nova no Supabase; decidir se vale.
- Fotos novas e revogar o convite de teste depois de publicar.
- **Vercel (grátis):** a conexão com a Vercel funciona (time "wes"), mas ela não tem acesso ao repositório no GitHub. Em vercel.com/new, escolha Import Git Repository, autorize o app da Vercel no repositório `wesleystocco/afterstep` e importe com as opções padrão (Vite, `npm run build`, pasta `dist`). O build já sabe servir na raiz quando roda na Vercel (commit cb46475). Cada push no ramo `etapa-4-progressao` vira uma prévia; a `main` vira o site principal. Rode antes os SQL 0005 a 0008, porque a prévia usa o mesmo banco do site.

## Para você revisar

Escolhas que fiz sozinho. Se não gostar de alguma, diga qual; cada uma está num commit separado e dá para desfazer.

- **Como o app funciona** (d548d8a): tela nova no Perfil, logo acima do Painel de administrador. Textos curtos com os números do Coach (2,5 kg, 1 kg, 14 dias). Fecha tudo ao abrir; quem quiser lê só o tópico que interessa.
- **Primeiro uso** (c8fa8cf, 864378d): para quem não tem ficha, a faixa da semana some da HOME e de Treino (só mostrava folgas). O treino de hoje oferece "Criar uma ficha à mão" e logo abaixo vem Montar meu treino. Quem tem fichas sem dia vê "Escolha uma ficha para hoje" em vez de "Dia de descanso".
- **Política de privacidade** (072409f): o texto provisório agora diz o que professor e dono da academia veem. Continua precisando de revisão jurídica.
- **Sincronização** (0095a3f, a39feed): numa falha, o app tenta de novo sozinho, cada vez esperando o dobro, até 5 min. Com a conta bloqueada ou sessão vencida, isso vira uma tentativa a cada 5 min, sem custo perceptível.
- **Cardápio não é IA** (df8e1c2): é montado por regras dentro do aparelho, sem enviar nada para fora. No app ele se chama "Cardápio de exemplo", nunca "IA", e sempre diz "exemplo para inspirar, não é prescrição; para um plano alimentar, procure um nutricionista". Uma IA de verdade precisaria de servidor, chave paga e cuidado com LGPD (os dados de comida iriam para outra empresa).
- **Professor mandando cardápio** (df8e1c2): pedido pelo dono, mas no Brasil prescrever dieta é atribuição do nutricionista (CFN); o personal fica exposto. Por isso o professor digita a meta (o app não mostra a nutrição do aluno para ele), o texto fala em "exemplo" e lembra do nutricionista. Vale ver com um advogado antes de vender para academias. Isso muda o antigo "o app não prescreve dieta" da especificação.
- **Limites do cardápio**: só monta entre 1200 e 5000 kcal por dia; fora disso manda procurar um nutricionista.
- **Preços e valores estimados**: preços médios de mercado por kg (mudam por cidade e época). Os valores dos itens fora da TACO (cerveja, pizza, lanches) são médias de rótulos, marcados no app como estimativa.
- **Avisos do dia**: limites usados: passou mais de 100 kcal ou 5% da meta; 25 g de açúcar em bebidas já avisa e 50 g vira alerta; álcool vira alerta a partir de 300 kcal; 3 itens de fritura, lanche ou ultraprocessado; 3 dias sem treinar. São fáceis de ajustar em `src/nutrition/insights.ts`.
- **Tela de entrar** (d936349): mantive o limão e a foto da academia; a marca ficou enorme e o resto quieto. Não pus "Esqueci a senha" porque ainda não existe esse fluxo (seria um link quebrado).

- **HOME no computador** (1dff768): em faixas que sempre fecham a largura. Treino do dia 2/3 com check-in e coach 1/3; semana inteira; atalhos em 2 colunas; Água, Nutrição e Corpo lado a lado com a mesma altura (entre 960 e 1179 px, dois em cima e Corpo deitado embaixo). No celular, o selo de sincronização ficou curto ("Offline · 1"); a frase inteira fica no toque longo e no leitor de tela.
- **Ficha sem "manual"** (f87c49f): a etiqueta só aparece quando a ficha veio do professor ou das regras.
- **Prévia da folha A4** (f87c49f): na Recepção do painel, no computador, a folha aparece inclinada ao lado do QR, como papel. É a mesma que sai na impressora.
- **Botões de texto** (f87c49f): "Tornar professor", "Remover", "Sair da academia" e afins agora são discretos (14 px). Antes usavam o estilo do "×" do editor, com 22 px e coral.
- **0010_grants** (dcf823b): acesso do app às tabelas antigas escrito no SQL, sem depender do padrão do Supabase.

- **Academias, privacidade** (8dc3272, b2e047b): o dono nunca vê carga, medida, nutrição nem saúde, só contagens, nomes e datas. O professor vê treinos só de quem ligou "Compartilhar meus treinos com professores" (começa desligado) e, desses, data, ficha, séries e a maior carga. O dono não abre a área do professor; se ele também dá aula, usa uma segunda conta como professor.
- **Uma academia por pessoa** (8dc3272): entrar em outra exige sair da atual. O dono não pode sair da própria academia.
- **Vagas** (9c5f9c4): só alunos ocupam vaga; o código da academia vale enquanto houver vaga, e quem sai libera a dele. Os limites 100/300/500/1000 e os preços estão em docs/COMERCIAL.md.
- **Marca** (8dc3272, b4a74b6): a cor da academia troca o limão em todo o app; cores com contraste menor que 7 contra o fundo são recusadas. Sem academia, continua o limão.
- **Check-in na recepção** (6783d0b): um por pessoa a cada 3 horas; o QR abre o check-in, ou o cadastro com o código preenchido para quem não tem conta.
- **"Sumidos"** (b4a74b6): aluno sem treino nem check-in há 14 dias ou mais.
- **Biblioteca qrcode** (b4a74b6): instalada para desenhar o QR; só carrega dentro do painel do dono.

- **Baixar a carga (item 2):** só depois de **duas** vezes seguidas abaixo do mínimo sem nada de sobra; uma vez ruim só mantém. Baixa ~10% arredondado para 2,5 kg (60 → 55 kg) e volta para o mínimo de repetições. O check-in nunca desfaz a redução (subiria a carga). Texto: "Nas duas últimas vezes ficou abaixo de 8 repetições. Baixe para 55 kg e capriche na técnica."
- **Passo pelo equipamento (item 3):** barra, máquina, cabo e equipamento desconhecido sobem 2,5 kg; halter e halteres sobem 1 kg (em academia com halteres de 2 em 2 kg isso não existe: se for o seu caso, diga e eu troco para 2 kg). Peso do corpo não usa carga: +1 repetição quando todas as séries chegam ao mínimo com 2 de sobra, até o topo da faixa + 4; dali sugere uma versão mais difícil. Sem carga, a tela mostra "11 repetições" em vez de "0 kg × 11".
- **Versão mais fácil ou mais difícil (item 4):** o botão aparece na **Ficha** (não durante a sessão, para não atrapalhar no meio do treino). Mais fácil: com carga, depois de três vezes seguidas abaixo do mínimo (a carga já baixou uma vez e não resolveu); no peso do corpo, depois de duas. Mais difícil: quando o peso do corpo chega ao topo + 4. Troca só aquele exercício, mantém séries e repetições, e pede confirmação. Pares: Barra fixa ↔ Puxada frontal, Remada curvada ↔ Remada baixa, Flexão → Supino na máquina (e Supino reto como mais difícil), Supino reto → Supino na máquina, Agachamento livre ↔ Leg press, Agachamento búlgaro ↔ Afundo, Stiff ↔ Mesa flexora, Mergulho no banco → Tríceps corda (e Tríceps testa como mais difícil), Tríceps testa → Tríceps corda.
- **Lembrete de 4 semanas (item 5):** cartão "4 semanas de plano" na HOME, com o desenho da rede, "Refazer o plano" e "Agora não". Conta 28 dias desde que o plano foi montado (ou desde a última vez que você dispensou). Só aparece para quem já respondeu Montar meu treino e tem fichas montadas por regras. A data fica só no aparelho; num aparelho novo, vale a data das fichas.
- **Acabamento (item 6):** **Água não mexi**, porque é a tela que você elogiou. **Nutrição:** "Restam 1.469 kcal" quebrava em duas linhas; agora o número vem grande na fonte de cartaz com "kcal restantes" embaixo, e o número do anel também. As barras de proteína, carboidrato e gordura ficavam vazias sem meta; agora mostram a parte das calorias do dia que veio de cada uma ("69 g · 30%"). **Evolução:** números grandes na fonte de cartaz, e o cartão de peso diz quanto mudou no período ("−1,1 kg em 3 semanas") em cinza, sem dizer se é bom ou ruim. Não pus animação nova: o gráfico já desenha ao abrir.
- **Ronda extra:** a dica do Coach durante o treino era um texto cinza pequeno; virou uma faixa com borda (verde normal, **laranja quando é para baixar a carga**, lilás quando vem do check-in). Treino e Corpo passaram a usar a fonte de cartaz nos números e no nome do treino, como a HOME; "83,2 cm" não quebra mais de linha. Check-in e Perfil ficaram como estavam: estão limpos e funcionais.
- **Correções da revisão:** (1) depois de baixar a carga, a carga nova ganha duas chances antes de baixar de novo; antes ia 60 → 55 → 50 em sessões seguidas. (2) Um "Aceitar" antigo na HOME prendia a sessão numa carga velha para sempre; agora, se a sugestão mudou desde o aceite, vale a sugestão nova.
- **Abertura mais leve:** as telas (menos entrada, cadastro e HOME) agora carregam sob demanda e são baixadas em segundo plano 1,2 s depois que o app abre. O JavaScript inicial caiu de 290 para 235 KB comprimidos (cerca de 19%). O CSS continua inteiro e idêntico ao de antes (conferi byte a byte), para nenhuma tela perder estilo. Ganho modesto; se notar qualquer tela piscando ao trocar de aba, é este o commit a reverter.
- **Vibração no treino (só Android; iPhone não tem):** vibra curto ao salvar a série e de novo quando o descanso acaba, para avisar com o celular no bolso. Pular o descanso não vibra.
- **Tela acesa durante o treino:** a tela de treino pede ao navegador para não apagar a tela (gasta um pouco mais de bateria só enquanto ela está aberta). Se preferir que apague normalmente, é só vetar.
- **Recorde na hora:** quando a série bate o melhor que você já fez no exercício (mais carga, ou mais repetições com a mesma carga), aparece uma faixa laranja "Novo recorde: 70 kg × 9" com faíscas, que some em 4,5 s. Comemora uma vez por treino; na primeira vez no exercício não conta (mesma regra do resumo).
- **Dica que acompanha a série:** depois de uma série que chega na meta do dia, a dica do Coach troca "Sugestão 67,5 kg × 9" por "Meta de hoje batida: 67,5 kg × 9" (com um visto). Antes ela repetia o alvo mesmo depois de você passar dele.
- **Últimas vezes na ficha:** cada exercício que já tem treino encerrado ganha "Últimas vezes", fechado por padrão; abre as 5 últimas com data, melhor série e quantas séries.
- **Objetivos e preferências (base do treinador):** novo objetivo **Reduzir gordura** (10 a 15 repetições, descanso 15 s mais curto, abdominal no fim; o físico não soma por cima). O cadastro ganhou um segundo passo, que dá para pular: segundo objetivo, atividades de que gosta para o aeróbico e "prefiro evitar impacto". No Perfil dá para mudar tudo isso a qualquer hora, e ao trocar o objetivo aparece "Refazer o plano com o novo objetivo". Montar meu treino mostra o **Aeróbico da semana**: minutos pelo objetivo (150 para Reduzir gordura e Saúde, 180 Condicionamento, 60 Hipertrofia e Força, 120 se o segundo objetivo for aeróbico), a atividade de que você gosta (sem corrida, esporte ou dança/luta se evita impacto; caminhada se nenhuma), nos dias livres primeiro e depois do treino se faltar dia. Precisa rodar a migração **0008** no Supabase antes de publicar.
- **Regra do físico continua como estava** (gordura acumulada ou IMC 30+ mexe em repetições e descanso). Seu texto diz que peso e biotipo não devem ser regra; antes você tinha pedido o plano conforme o físico. Fica para você decidir: posso tirar e deixar só o objetivo mandar.
- **Aeróbico do dia na HOME e em Treino:** no dia de descanso aparece "Bicicleta, 40 min" com o ritmo (dá para conversar, mas não para cantar); quando não sobra dia livre, aparece no cartão do treino como "depois do treino". Usa os dias que já têm ficha, não os do modelo.
- **Aviso fixo "Quando parar":** no fim de Montar meu treino e, fechado, embaixo de Concluir série. Dor no peito, tontura, falta de ar fora do normal, coração muito acelerado ou irregular: parar e, se não passar, procurar atendimento. Não pergunta nem guarda nada. O texto é meu; vale passar pela revisão jurídica junto com o resto.
- **Força como segundo objetivo:** o primeiro exercício de cada ficha fica em 5 a 8 repetições com 150 s de descanso; o resto segue o objetivo principal. Os outros segundos objetivos só mexem no aeróbico.
- **Som no fim do descanso:** chave no Perfil, desligada por padrão e guardada só no aparelho. Bipe curto de 880 Hz feito na hora (sem arquivo). O navegador só libera som depois de um toque, então ele é liberado no toque de Concluir série.
- **Rewind do mês** (inspirado no resumo do Spotify): telas em sequência, toque para avançar. Treinos e minutos (comparando com o mês anterior), repetições e kg ("o peso de N carros populares", 1 carro = 1 t), exercício do mês, região mais treinada (superiores, pernas, abdômen ou equilibrado quando ninguém passa de 10 pontos), dia preferido e um resumo com Compartilhar (texto). Na primeira semana do mês mostra o mês que fechou. Convite na HOME e em Evolução. Tudo calculado no aparelho, nada novo coletado.
- **Evolução:** recordes mostram até 3 nomes e "e mais N". **Treino:** faixa da semana com nomes curtos.
- **Primeira carga pelo peso do corpo** (pedido do dono: "os treinos têm que estar relacionados ao peso da pessoa"). Exercício nunca feito agora vem com carga: fração do peso (ex.: supino reto 0,4 × peso, leg press 1,0 ×, rosca martelo 0,08 × por halter), ajustada pelo físico (gordura ×0,85, definido ×1,1, atlético ×1,2) e arredondada para baixo no passo do equipamento. Aparece na sessão ("Primeira vez: 25 kg × 8 pelo seu peso"), na ficha, no cartão do coach da HOME e no resultado de Montar meu treino. Só usa o peso com a permissão de medidas ligada. **Números provisórios e conservadores, para um profissional revisar** (tabela em `src/coach/startLoad.ts`).
- **Por que essa sugestão?** Na sessão, a dica do coach virou botão: tocar abre a regra em uma frase ("Nas duas últimas vezes ficou abaixo de 8 repetições..."). O selo "regras" ali virou "por quê?"/"fechar".
- **Força relativa:** em Evolução, abaixo da carga máxima, "0,9× o seu peso" (peso mais recente, só com a permissão de medidas). Some abaixo de 0,3×.
- **Rewind: recordes.** Nova tela depois do exercício do mês: quantas vezes um exercício passou da melhor carga de antes (a primeira vez não conta) e o maior salto ("Supino reto, de 60 kg para 70 kg"). Some quando não houve recorde. Também entra no texto do Compartilhar.
- **HOME reordenada:** treino de hoje, check-in, coach, semana, Rewind, plano, água/nutrição, corpo, últimos treinos. O que muda o treino de hoje fica colado nele. Rewind na HOME só com 4+ treinos no mês ou na semana em que o mês fechou (em Evolução aparece sempre). No desktop a grade preenche buracos (dense): coach e check-in ao lado do treino.
- **Rewind como imagem:** o Compartilhar manda um PNG 1080×1920 (story) desenhado no aparelho, com treinos em fonte de cartaz, minutos, repetições, recordes (ou kg), exercício do mês e a barra de regiões. Sem suporte a arquivo, cai no texto. Botão "Baixar imagem" para o computador.
- **Peso do corpo no volume:** flexão conta ~64% do peso, barra fixa 100%, mergulho no banco 50% (prancha e abdominal ficam de fora). Vale no resumo do treino, nos últimos treinos da HOME, no total do Perfil e no Rewind. Só com a permissão de medidas. **Percentuais provisórios, para um profissional revisar** (`src/coach/bodyweight.ts`).
- **Sequência de semanas:** no cartão Semana da HOME, selo "3 semanas seguidas" quando a pessoa bate os dias do plano por 2+ semanas seguidas (meta = dias com ficha; sem plano por dia, os dias por semana do perfil). A semana atual não quebra a sequência enquanto corre. Também: "1 de 1 treino" no singular.
- **Volta depois de pausa:** com 14+ dias sem o exercício, a sugestão baixa ~10% (passo do equipamento) e volta ao mínimo de repetições: "Faz 3 semanas desde a última vez. Volte com 55 kg × 8 e suba de novo nas próximas." 14 dias é provisório.
- **Nutrição:** a base TACO (143 alimentos) agora vem dentro do app; antes dependia do SQL 0006 e por isso a busca estava vazia. Com o SQL rodado, a linha do servidor tem prioridade.
- **Sincronização:** tabela ou coluna que o servidor ainda não tem não trava mais o resto; o perfil envia o básico e o admin mostra quais SQL faltam.

- **Quem cadastra quem** (c27c20d, d47f137): você (admin do app) cria a academia em Admin → Academias e recebe um convite de dono de 1 uso; manda para a pessoa, ela se cadastra com ele e vira dona só daquela academia. "Novo convite de dono" cancela o anterior que ninguém usou. O dono **não consegue** criar academia nem convite de dono (bloqueado no SQL).
- **Professor também convida aluno** (d47f137, ff46be2): você disse que quem cadastra alunos é o dono e o professor. O professor só cria convite de aluno e vê só os convites dele; o dono vê todos. Convites de 1, 10, 30 ou 100 usos; aluno ainda precisa de vaga no plano.
- **"Mesmo dia" é pelo horário de Brasília** (c27c20d): vira à meia-noite de São Paulo. Quem clicar primeiro em "Atender hoje" fica com o aluno; "Liberar" solta para outro. Mandar ficha conta como atender. No dia seguinte qualquer professor pode atender de novo.
- **Paletas prontas no lugar da cor livre** (d47f137): 8 paletas de duas cores (Lima, Oceano, Brasa, Uva, Ouro, Rosa, Menta, Gelo), todas com contraste alto no fundo escuro. A cor livre que existia antes saiu da tela. Lima continua o padrão.
- **Logo guardada no banco** (c27c20d): a logo vai como imagem reduzida (até ~180 KB) dentro da academia, sem serviço de arquivos. Se um dia quiser logos grandes, passo para o armazenamento do Supabase.
- **Foto de perfil** (7b8ea2e): reduzida no aparelho para 256 × 256 (corte quadrado no centro). O professor e o dono veem a foto do aluno; ninguém de fora da academia vê.
- **Trocar o código e o plano não mexem nos convites** (d47f137): antes, trocar o código da recepção cancelava todos os convites, e trocar o plano mudava os usos de todos. Agora só o código da recepção muda.
- **Resumo do treino sem troféu** (f49f615): no lugar do troféu entrou o desenho do equipamento mais usado com o selo "Concluído", como na sua referência. Os desenhos são feitos no próprio app em traço (nenhuma foto baixada) e mudam de cor com a paleta da academia.
- **Rewind só como imagem** (ca17634): sem texto. Botões "Baixar story" e "Baixar PNG"; no celular que permite, também "Postar nos stories", que abre o compartilhar com a imagem pronta. A imagem usa as cores da academia. O PNG quadrado mostra só os 2 primeiros destaques para não apertar.

- **"Repetir de ontem" copia tudo** (96a6783): os itens entram em hoje com os mesmos gramas ou ml. Se preferir que pergunte antes, é uma confirmação a mais.
- **Recarrega sozinho em versão nova** (9886576): uma vez a cada 30 s no máximo, para não entrar em laço. Nada do que está no aparelho se perde.
- **"Treino B" vira só "B" na faixa da semana** (c452af6): a palavra "Treino" ou "Ficha" sai do nome curto. A ficha continua com o nome inteiro em todo o resto.
- **Senha esquecida, por enquanto** (7fc29c3): o login manda falar com quem enviou o convite, e o README tem o SQL para você definir uma senha provisória. O "Esqueci a senha" de verdade depende de um serviço de e-mail próprio (veja "Precisa do dono").
- **Botão "Aceitar" do Coach** (fcd7859): a sessão já abre com a carga sugerida, tocando ou não; o botão só guarda a sugestão em "o que o app aprendeu". Deixei a frase explicando em vez de tirar o botão; dá para tirar e deixar só "Ajustar".
- **Luzes do fundo paradas e botão sem pulsar** (3a6dbec): eram o que mais pesava no celular. O brilho continua, só não se mexe. Se sentir falta do movimento, volto só no computador.
- **Bonequinho de frente e de costas** (578756a): os dois lados aparecem juntos, menores; costas, glúteos e posterior só existem atrás. Se preferir só a frente maior, é uma linha.
- **Peso do dia pergunta por padrão** (0f7a2e7): só com Medidas corporais ligadas e depois da primeira pesagem; some ao pesar ou ao tocar em "Não perguntar todo dia" (religa no Corpo). Não é dado novo: é o mesmo peso de antes.
- **Gráfico do peso sem cor de bom ou ruim** (0f7a2e7): "1,7 kg a menos em 30 dias" em branco, porque perder pode ser ruim para quem quer ganhar.
- **Admin edita a marca, não o resto** (ffb84ff): nome, paleta e logo de qualquer academia. Convites, membros e código continuam com o dono. O painel não mostra nenhum dado de treino ou saúde, só contagens.
- **Fotos no Treino com o desenho por cima** (4dae2ad): mantive o desenho do equipamento (você tinha pedido) sobre a foto escurecida. Se ficar carregado, tiro o desenho das miniaturas.
- **"Ver como fazer" abre o YouTube** (38cad73): sai do app numa aba nova, buscando "como fazer <exercício> execução correta". Só o nome do exercício vai junto.
- **Busca de alimentos** (a606380): entre nomes que começam igual, os do dia a dia vêm antes (digitar "pão" mostra pão francês antes de pão sírio). Os valores dos 80 novos são médias de rótulos e tabelas, conferidos contra os macros por teste.
- **Sobre você para quem já usa o app** (ae27804): na próxima abertura, todo mundo (Maria Laura inclusive) passa por uma tela que pergunta só o que é novo: sexo, ano de nascimento, condicionamento, foco e, com o consentimento de saúde, fumo e álcool (sempre com "Prefiro não dizer"). Nada do que a pessoa já tinha é apagado. Peso e altura continuam opcionais, em Medidas.
- **Treino por pessoa** (fec40b4): mulheres começam com cargas menores (superiores ×0,6, inferiores ×0,85) e 2 repetições a mais, salvo quem quer força; menos de 18 anos, 50+ e 60+ começam mais leves; 60+ ganha máquinas primeiro, no máximo 3 séries e pelo menos 10 repetições; descanso +15 s a partir dos 40 e +30 s a partir dos 60. Fumante, quem bebe com frequência ou tem condicionamento baixo começa o cardio em 70% dos minutos e sobe aos poucos. Valores conservadores, de literatura geral; **não foram revistos por um profissional** (`PEOPLE` em `src/coach/plan.ts`, `loadFactor` em `src/coach/startLoad.ts`).
- **Foco Inferiores, Superiores ou Equilibrado** (fec40b4, 4cf7904): o padrão é Inferiores para mulher e Equilibrado para homem, e a pessoa troca quando quiser. Com foco, a semana não repete o mesmo exercício e cada ficha começa por um exercício grande.
- **87 exercícios novos** (439d605): 120 no total, 13 de glúteos. Entram no banco só quando o SQL 0014 rodar.
- **Fotos de mulheres** (pendente): as fotos de exemplo continuam as aprovadas em 16/12. Fotos novas, de mulheres treinando, precisam da sua permissão para baixar (nome, autor e licença de cada uma).
- **Fórmulas** (61b6df4): Mifflin-St Jeor, Tanaka, Epley, fita da Marinha, 1,6 a 2,2 g/kg de proteína e 35 ml/kg de água; déficit de 500 kcal sem passar do piso de 1200 (mulher) ou 1500 kcal (homem) nem da taxa basal; superávit de 300. Tudo é marcado como estimativa; nada é salvo, salvo o botão "Usar como meta".
- **Base de alimentos** (9cbc2b1): 5.369 itens novos, cerca de 5.700 com os que o app já tinha. Fontes: TACO (via brolesi/taco, licença MIT), POF 2008-2009 do IBGE, USDA SR Legacy (domínio público) e 80 pratos e bebidas estimados. Decisões: **os nomes do USDA são traduzidos por dicionário**, então alguns soam "de tabela" ("Feijão-de-lima, grãos maduros, cru"); item sem tradução completa ficou de fora. **Cortes americanos de boi, porco e cordeiro ficaram de fora** (não batem com o açougue daqui). Os 44 pratos do kit vieram só com kcal: proteína, carboidrato e gordura foram **estimados pelo tipo de prato**. Itens cujas kcal não fecham com os macros foram descartados. Na busca, os alimentos curados do app vêm primeiro, depois as fontes brasileiras, as estimativas e por último o USDA. Cada item mostra de onde veio. Para gerar de novo: `node scripts/food-base/build.mjs <pasta com os arquivos baixados>`.
- **Avisos do dia para a base nova**: álcool, bebida doce, doce e fritura agora também são reconhecidos pelo nome, para valer nos itens da base grande e no que a pessoa cria à mão.

## Registro

- 16/12/2026: roteiro criado. Ramo `etapa-3-treino-automatico` com HOME nova, Montar meu treino, corpo rápido e fotos.
- 17/12/2026 05h: item 1 tentado, `test:rls` falhou no cadastro ("Database error saving new user": o convite de teste deve ter esgotado). Nada juntado na `main`.
- 17/12/2026 05h: item 2 feito. Regra de baixar a carga em `rules.ts`, `recentPerformances` em `session.ts` e `suggestionFor` (`src/coach/suggest.ts`) usado na HOME, Ficha, sessão e resumo. 380 testes passam.
- 17/12/2026 05h: item 3 feito. `stepFor` e progressão por repetições no peso do corpo (`rules.ts`), `formatSuggestion` na HOME, Ficha e sessão. 390 testes passam.
- 17/12/2026 06h: item 4 feito. `src/coach/variations.ts`, `swapExercise` em `routines.ts`, oferta em `suggestionFor` e botão com confirmação na Ficha, conferido no navegador em 375 px. 398 testes passam.
- 17/12/2026 06h: item 5 feito. `src/coach/review.ts`, `PlanReviewCard` na HOME, data gravada em `applyPlan` e `seedTemplateRoutines`. Conferido no navegador em 375 px. Testes e montagem passam.
- 17/12/2026 06h: item 6 feito. Nutrição e Evolução ajustadas, conferidas em 375 e 1440 px sem nada vazando da tela.
- 17/12/2026 06h: ronda extra. Dica do Coach com destaque por motivo (sessão), números de cartaz em Treino, Ficha e Corpo.
- 17/12/2026 06h: revisão própria. Duas correções na lógica do Coach (redução em cascata e aceite antigo).
- 17/12/2026 06h: telas sob demanda com pré-carregamento (JS inicial -19%), CSS idêntico ao anterior.
- 17/12/2026 06h: vibração ao salvar série e no fim do descanso.
- 17/12/2026 06h: tela acesa durante o treino.
- 17/12/2026 06h: recorde comemorado na hora da série.
- 17/12/2026 06h: dica do Coach reconhece meta batida dentro do treino.
- 17/12/2026 06h: histórico do exercício na ficha.
- 17/12/2026 06h: objetivos e preferências no cadastro e no Perfil, objetivo Reduzir gordura, aeróbico da semana (migração 0008).
- 17/12/2026 07h: aeróbico do dia nos cartões de HOME e Treino.
- 17/12/2026 07h: aviso Quando parar no plano e na sessão.
- 17/12/2026 07h: item 7, força como segundo objetivo.
- 17/12/2026 08h: item 8, som opcional no fim do descanso.
- 17/12/2026 08h: item 9. Contraste medido no navegador: texto cinza no ciano 7,7:1, no laranja 7,7:1, título laranja 8,8:1 (mínimo 4,5). Foco de teclado já coberto pelo anel global. Corrigido: no cadastro, o foco vai para o título do passo 2.
- 17/12/2026 08h: Rewind do mês, recordes, faixa da semana, base da Vercel.
- 17/12/2026 09h55: site publicado na Vercel (afterstep-eta.vercel.app), versão etapa-4.
- 17/12/2026 10h40: primeira carga pelo peso do corpo.
- 17/12/2026 11h: dica do coach explica a regra ao tocar.
- 17/12/2026 11h20: carga máxima comparada ao peso do corpo.
- 17/12/2026 11h45: Rewind com recordes do mês.
- 17/12/2026 12h10: hierarquia da HOME, conferida em 375 px e 1440 px.
- 17/12/2026 12h40: Rewind compartilha imagem de story.
- 17/12/2026 13h10: peso do corpo conta no volume de flexão e barra fixa.
- 17/12/2026 13h35: sequência de semanas na HOME.
- 17/12/2026 13h10: base de alimentos no app, sincronização tolerante a SQL pendente, volta depois de pausa.
- 17/12/2026 13h25: academias (tela do aluno, painel do dono, área do professor, aba Academias no admin), SQL pendente num arquivo só, documento comercial.
- 17/12/2026 13h45: card do dono na HOME, Rewind do ano, área do professor fechada para o dono, revisão do SQL 0009.
- 17/12/2026 15h: HOME do computador refeita em faixas alinhadas (a reclamação do print). Conferi todas as telas em 1440, 1024 e 375 px. Painel do dono no computador, folha A4 do QR, abas acessíveis (setas, Home/End), `supabase/TUDO.sql` com conferência, testado num Postgres de verdade (vazio, de novo e no estado atual: 78 itens ok). 624 testes passam, publicado na Vercel. `test:rls` 28/28 com o convite novo.
- 17/12/2026 (tarde): papéis separados (admin do app, dono, professor), convites com quantidade, um professor por aluno por dia, fotos, perfil do professor, marca com 8 paletas e logo, desenho do equipamento no treino, Rewind com resumo final em story ou PNG. Migração 0011 no `TUDO.sql`. 668 testes passam; fluxo dos papéis conferido num Postgres local (PGlite).
- 18/12/2026 08h: SQL 0001 a 0011 rodado pelo dono (94 itens ok). `test:rls` achou um teste velho (chamava a função antiga de criar academia); corrigido e com testes novos dos papéis da 0011: 30/30 no Supabase. Item 1 feito: `etapa-2-nutricao` e `etapa-3-treino-automatico` juntadas na `main` (avanço direto, sem conflito), 369 testes, tipos e build ok, push.
- 18/12/2026 09h: com o OK do dono, `etapa-4-progressao` juntada na `main` (avanço direto). Na `main`: 668 testes, tipos e build ok, sem segredos no build; GitHub Pages publicado e servindo o mesmo build (`index-BZTMa0rD.js`).
- 18/12/2026 (manhã): bloco de nutrição pedido pelo dono: bebidas em ml, ~110 comidas e bebidas do dia a dia, "Seu dia" com avisos pelo objetivo, cardápio de exemplo com orçamento, professor envia cardápio (SQL 0012, conferido no PGlite: 100 itens ok e fluxo inteiro ok). Tela de entrar refeita. Hierarquia conferida em 375 e 1440 px (Home, Nutrição, Cardápio, Treino, Perfil, Entrar, Cadastro). 709 testes passam; tipos e build ok.
- 18/12/2026 (tarde): com o OK do dono, `etapa-4-progressao` juntada na `main` (avanço direto, f60d3fe). Na `main`: 709 testes, tipos e build ok, sem segredos no build; GitHub Pages publicado e servindo o mesmo build (`index-xmgKz0v8.js`). O SQL 0012 ainda depende do dono.
- 18/12/2026 (tarde): dono rodou o `TUDO.sql` com a 0012; `test:rls` 31/31 no Supabase. Bebidas em ml e cardápio do professor já sincronizam.
- 18/12/2026 12h: itens 34 a 37 (ajuda no app, primeiro uso, sincronização que insiste, README novo). 725 testes, tipos e build ok, sem segredos no build. Conferido no navegador em 375 e 1440 px. Publicado na Vercel (`index-DA5wK6aj.js`). Fica no ramo `etapa-4-progressao`; a `main` só com o OK do dono.
- 18/12/2026 12h30: itens 38 a 44 (recarga em versão nova, login, Repetir de ontem, explicações do Coach e do RIR, selos de volta a pílula, "Treino B", sincronização parada, visão geral). 740 testes, tipos e build ok, sem segredos no build. Conferido no navegador em 375 px. Publicado na Vercel (`index-Ddgovb5p.js`). Fica no ramo `etapa-4-progressao`; a `main` só com o OK do dono.
- 18/12/2026 13h30: com o OK do dono, a `main` avançou até 45dc79c (21 mudanças, sem conflito). GitHub Pages publicado e conferido (`index-BP2okGff.js`, com o código novo).
- 18/12/2026 (fim da tarde): itens 45 a 52 (card do Corpo, bonequinho, app mais leve, painel do admin com edição de academias, 80 alimentos, peso do dia com gráfico, fotos no Treino, Ver como fazer). 773 testes, tipos e build ok, sem segredos no build. Conferido no navegador em 375 e 1440 px. Publicado na Vercel (`index-DKmpynEn.js`). SQL 0013 depende do dono. Fica no ramo `etapa-4-progressao`; a `main` só com o OK do dono.
- 18/12/2026 (noite): a pedido do dono, o site ganhou o endereço afterstep-app.vercel.app (grátis, ligado ao mesmo projeto; o antigo continua). README e visão geral atualizados.
- 18/12/2026 (noite): ícone do iPhone corrigido na Vercel e passo a passo de instalação no iPhone; ícone novo (A de degraus). Teste de carga (`scripts/stress-test.mjs`): site sem falhas até 200 pessoas abrindo sem parar (teto foi a internet deste PC); servidor de dados sem erros até 400 pessoas sem login, ritmo e demora estáveis até 200 (cerca de 290 ms). Modo `api-logado` pronto para o dono rodar com uma conta de teste: o login é no terminal dele.
- 18/12/2026 (noite): Sobre você (sexo, idade, condicionamento, foco e hábitos, pedido de novo a quem já usa o app sem apagar nada), treino por pessoa, 87 exercícios (120 no total), tela Fórmulas, base de alimentos com 5.369 itens novos (TACO, POF/IBGE, USDA traduzido, pratos e bebidas) e avisos do dia para eles. 844 testes, tipos e build ok, sem segredos no build. SQL 0014 rodado pelo dono. Publicado na Vercel (`index-CZADNi40.js`). Fica no ramo `etapa-4-progressao`; a `main` só com o OK do dono.
- 18/12/2026 (noite): com o OK do dono, a `main` avançou até f53adde (10 mudanças, sem conflito). GitHub Pages publicado e conferido (`index-Ck6NnMcV.js`, com a base de alimentos).

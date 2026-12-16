# AFTERSTEP — treino montado pelo corpo, corpo rápido e HOME nova: desenho

Continua `2026-12-16-afterstep-completo-design.md`. Ramo `etapa-3-treino-automatico`, a partir de `etapa-2-nutricao`.

## Intenção e por quê
O dono achou o app "morto": falta movimento, a HOME parece fraca perto dos exemplos da Kombai, e o treino não leva em conta o corpo da pessoa. Ele quer que o app monte o treino sozinho a partir do físico, e que quem não tem fita ou balança consiga descrever o corpo em segundos.

## Metas
1. **Corpo rápido:** altura, peso e tipo de físico (com gordura acumulada, normal, definido, atlético) em uma tela, sem medir nada.
2. **Montar meu treino:** quatro perguntas (objetivo, dias por semana, tempo por treino, academia ou casa) mais o corpo; uma animação de rede liga as respostas ao plano; a semana sai pronta, com o motivo de cada escolha.
3. **HOME nova:** cartão do treino de hoje grande, tipografia esportiva com personalidade, números grandes e uma entrada animada coreografada.

## Não-metas
IA de verdade ou servidor (o dono escolheu regras: grátis, sem internet, nada sai do aparelho). Fotos e Body Scan continuam fora (revisão jurídica). Mudar a paleta: o verde-limão fica.

## Anti-metas
- Chamar a montagem de "IA" ou "rede neural" no texto: a animação é ilustração; o texto diz "montado a partir das suas respostas".
- Prometer resultado de saúde ("queima gordura") ou prescrever: o tipo de físico só ajusta repetições, descanso e escolha de exercícios.
- Apagar fichas que a pessoa criou à mão ao usar um plano novo.
- Coletar ou sincronizar altura e tipo de físico com Medidas desligada.

## Abordagens
- **A) IA (Claude) por servidor Supabase:** treino escrito por IA; custo por uso, chave a configurar, só com internet, dados do corpo saem para terceiros. **Descartada pelo dono.**
- **B) Regras no aparelho com animação de rede:** grátis, offline, privado, explicável. **Escolhida.**

## Como funciona
**Dados (`0007_plan_profile.sql`):** colunas novas em `profiles`: `height_cm` (120–230), `body_type` (`gordura`, `normal`, `definido`, `atletico`), `session_minutes` (20–120), `train_place` (`academia`, `casa`), com permissão de atualização pelo próprio usuário. Como as metas de nutrição, só viajam depois de preenchidas; altura e tipo de físico só viajam com Medidas ligada. O peso do corpo rápido vira um registro normal de Medidas. "Apagar Medidas" em Privacidade limpa também altura e tipo de físico.

**Regras (`buildPlan`), função pura e testada:**
- Divisão por dias: 2 = Corpo todo A/B; 3 = Corpo todo A/B/C; 4 = Superior/Inferior A/B; 5 = Superior, Inferior, Empurrar, Puxar, Pernas; 6 = Empurrar/Puxar/Pernas duas vezes.
- Dias da semana: 2 = ter, sex; 3 = seg, qua, sex; 4 = seg, ter, qui, sex; 5 = seg a sex; 6 = seg a sáb.
- Exercícios por treino pelo tempo: 30 min = 4, 45 = 5, 60 = 6, 75+ = 7.
- Casa: só peso do corpo e halteres.
- Repetições pelo objetivo (como hoje). Físico com gordura acumulada (ou IMC ≥ 30 quando há altura e peso): +2 repetições, descanso −15 s, e abdominal ou prancha no fim. Definido ou atlético: +1 série nos dois primeiros exercícios. Normal: sem ajuste.
- Saída: fichas e uma lista "Por que assim" (uma linha por resposta que mudou algo).
- "Usar este plano" troca só as fichas de origem `regras`; as feitas à mão ficam.

**Telas:**
- `/treino/montar`: perguntas em cartões grandes (com silhuetas para o tipo de físico), depois cerca de 3 s de rede animada em SVG (entradas à esquerda, camada do meio, fichas à direita; pulsos correndo pelas ligações; com "reduzir movimento" vai direto ao fim), depois o plano com "Por que assim", "Usar este plano" e "Ajustar respostas".
- Entradas: botão na tela Treino, cartão na HOME, e o primeiro acesso leva para lá depois do objetivo.
- Corpo rápido: na tela Corpo, "Descrever meu corpo" abre altura e peso com − e + e os quatro cartões de físico.
- HOME: cartão do treino de hoje alto, com o nome da ficha na fonte de exibição nova (Big Shoulders Display, condensada e esportiva), arte do grupo muscular em SVG até as fotos serem aprovadas, números grandes com contagem, e uma entrada coreografada só ao abrir.

## Decisões minhas a confirmar
- Fonte de exibição Big Shoulders Display (licença aberta OFL) só em títulos grandes.
- Fotos (Unsplash) entram depois, com a lista aprovada pelo dono antes de baixar.
- Os números das regras acima são meus, conservadores, e ficam num só arquivo para ajuste.

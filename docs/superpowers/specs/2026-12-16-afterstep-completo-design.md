# AFTERSTEP — app completo e bonito (etapas 2 e 3): desenho

Continua `2026-12-15-afterstep-web-beta-design.md`. A etapa 1 (contas, treino, offline, PWA, administrador) está publicada em https://wesleystocco.github.io/afterstep/. Telas de referência: `docs/design/*.dc.html`.

## Intenção e por quê
O dono quer o app **completo**: quem usa treina, come, bebe água, mede o corpo e vê a evolução sem sair do app, com acabamento de produto que dê vontade de abrir todo dia. O beta hoje só tem treino; o resto estava desenhado e não foi construído.

## Metas
1. Água, Check-in, Medidas, Nutrição, Evolução e Privacidade completa funcionando como no desenho, no celular e no computador.
2. Tudo funciona **sem internet** e sincroniza como o treino (mesmo motor, mesmas garantias: nada perdido, nada duplicado).
3. Cada função é publicada **sozinha e já no visual final**, para o dono testar no celular antes da próxima.
4. Visual consistente: um sistema de design só (cartões em vidro com profundidade, ícones próprios, gráficos em SVG, movimento curto que respeita "reduzir movimento", telas vazias, de erro e offline bonitas).
5. O que está desligado em Privacidade não coleta, não aparece e não sincroniza.

## Não-metas
Fotos de progresso, Body Scan, notificações push, leitor de código de barras, receitas, ligação com relógios/balanças, aplicativo nativo, login social, vários idiomas. **Fotos e Body Scan são uma fase própria**, depois de revisão jurídica (foto do corpo é dado muito sensível).

## Anti-metas
- Perder ou duplicar um registro na sincronização.
- Uma pessoa ver dado de outra; o administrador ver treinos, comida, medidas ou check-ins (ele só vê contagens e datas).
- O app **prescrever** dieta ou calorias ou dar conselho médico. Metas de nutrição são digitadas pela pessoa.
- Telas de aparência diferente entre si.
- Publicar o app novo antes do banco estar pronto (ver "Ordem de publicação").

## Abordagem escolhida (C)
Base visual pequena primeiro; depois **uma função por vez**, cada uma já no visual final e publicada; no fim, acabamento nas telas da etapa 1. Descartadas: A (beleza de tudo antes das funções: semanas sem nada novo e visual ajustado às cegas) e B (funções primeiro, beleza no fim: telas refeitas).

Escolhas técnicas (decisão minha, o dono entrega resultado): gráficos em SVG feitos à mão (sem biblioteca; o pacote já passa de 500 kB); CSS próprio, sem biblioteca de componentes; cada função traz um arquivo SQL novo (`supabase/migrations/000N_*.sql`) que o dono cola no SQL Editor; testes de segurança (RLS) por tabela nova.

## Fatias, em ordem
Cada fatia termina com: testes verdes, build limpo, SQL (se houver) entregue ao dono, publicação, conferência no celular.

### 0. Base visual
Tokens refinados (profundidade, brilho, estados de foco), conjunto de ícones SVG (`src/ui/icons`), componentes `Ring` (anel de progresso), `LineChart`, `BarChart`, `EmptyState`, `Skeleton`, `Sheet` (painel que sobe de baixo), movimento (`prefers-reduced-motion` respeitado), mensagem de offline global, fronteira de erro (tela "algo deu errado" com botão de recarregar, sem perder dados). Barra de navegação ganha o item **Corpo** e o botão **+** (Adicionar) do desenho `QuickAdd`.

### 1. Água
Anel com litros e porcentagem; botões +150, +250, +500 ml e "Outra quantidade"; lista de hoje com horário e **×** para desfazer. Meta diária padrão 2,5 L, editável. Cartão na HOME com **+250 ml** num toque. Dia = data local do aparelho. Água pertence à permissão **Nutrição**.

### 2. Check-in
Quatro perguntas puláveis: sono (ruim, regular, bom, ótimo), energia (baixa, média, alta), dor muscular (nenhuma, leve, forte), humor (baixo, ok, bom). Um por dia; refazer no mesmo dia atualiza. O Coach usa só para a **carga do dia**: sono ruim ou energia baixa ou dor forte (qualquer um) gera a sugestão "manter a carga de hoje" com o motivo escrito; nunca reduz sozinho e o texto diz que não é avaliação de saúde. Cartão na HOME enquanto não feito. Pertence a **Dados de saúde** (sempre ligado).

### 3. Medidas
Peso do dia (− / + em 0,1 kg), origem (Manual ou Balança BIA, só um rótulo), gordura corporal % opcional quando BIA, e opcionais cintura, braço direito, coxa direita (cm). Histórico por data e cartão "Corpo" na HOME com último peso e data. Pertence à permissão **Medidas corporais**. Editar e excluir um registro.

### 4. Nutrição
Dia com seletor de semana; consumido de meta e restante; proteína, carboidratos e gorduras de meta; quatro refeições (café, almoço, lanche, jantar) com total e botão **+**. Busca de alimento com abas **Resultados** e **Recentes**, porção ajustável em gramas, e "Criar alimento manualmente" (nome, porção, kcal, P, C, G). **Metas digitadas pela pessoa**; um botão "Sugerir" preenche proteína (1,8 g/kg se houver peso) e divide o resto, rotulado "estimativa, não é orientação nutricional". Base de alimentos pequena (cerca de 100 itens brasileiros comuns, a partir da TACO/UNICAMP, importados por script de uma fonte oficial, não digitados de memória) em tabela global só de leitura, como os exercícios. Cada registro guarda uma **cópia** dos valores (nome, g, kcal, P, C, G), então editar a base nunca altera o histórico. Favoritos ficam fora desta versão. Pertence à permissão **Nutrição**.

### 5. Evolução
Períodos 4 semanas, 3 meses, 1 ano, Tudo. Carga máxima por exercício (escolher exercício), volume semanal, recordes e consistência (treinos no período), mais o gráfico de **peso** quando há medidas. Tudo calculado no aparelho a partir do que já está salvo; sem tabela nova. Estado vazio explica o que registrar para o gráfico aparecer.

### 6. Privacidade e estados
Tela do desenho `Privacy`: os seis interruptores (saúde, medidas, nutrição, aprendizado, estatísticas; fotos e Body Scan aparecem "indisponível nesta versão"). **Desligar corta o uso na hora** (some da navegação e da HOME, para de coletar e de sincronizar) e **não apaga**; apagar é um passo separado por categoria, com confirmação. **Exportar meus dados** gera um arquivo JSON no aparelho. **Excluir minha conta** (já existe no banco) pede o e-mail digitado. **Apagar o que o app aprendeu** limpa as sugestões aceitas. Estados vazio, de erro e offline revistos em todas as telas.

### 7. Acabamento da etapa 1
Treino, ficha, sessão, resumo, perfil, login e administrador passam ao padrão visual final; HOME fecha com todos os cartões (Treino, Coach, Nutrição, Água, Corpo, Check-in).

## Dados e sincronização
Mesmo motor da etapa 1: gravação local primeiro, `dirty`, `updated_at` estritamente crescente, `server_seq`, vence a edição mais recente, exclusão por `deleted_at`. Tabelas novas entram em `SYNC_TABLES` na ordem pais antes de filhos.

| Tabela | Campos principais | Observação |
|---|---|---|
| `water_logs` | `ml`, `logged_at` | uma linha por toque |
| `check_ins` | `day`, `sleep` 1–4, `energy` 1–3, `soreness` 0–2, `mood` 1–3 | **id determinístico** derivado de usuário + dia, para dois aparelhos no mesmo dia não criarem duas linhas |
| `body_measurements` | `measured_on`, `weight_kg`, `source`, `body_fat_pct`, `waist_cm`, `arm_cm`, `thigh_cm` | vários por dia permitidos |
| `meal_entries` | `day`, `meal`, `name`, `grams`, `kcal`, `protein_g`, `carbs_g`, `fat_g`, `food_id` opcional | cópia dos valores |
| `foods` | `slug`, `name`, `kcal`, `protein_g`, `carbs_g`, `fat_g` por 100 g | global, só leitura, `server_seq` como `exercises` |

Metas (água em ml, kcal, proteína, carboidrato, gordura) viajam em colunas novas de `profiles`, com permissão de atualização pelo próprio usuário (a trava de colunas da etapa 1 é estendida só a elas). Dia é sempre a **data local do aparelho** (`YYYY-MM-DD`). Todas as tabelas: RLS `user_id = auth.uid() and is_active()`, igual às da etapa 1, com teste de isolamento por tabela. `delete_my_account` já apaga tudo por cascata.

## Ordem de publicação (restrição)
Hoje um erro ao enviar uma tabela interrompe a sincronização inteira. Por isso, em cada fatia com tabela nova: **1)** o dono executa o SQL, **2)** os testes de RLS passam, **3)** só então a versão nova vai para a `main`. Além disso, o motor passa a **seguir adiante** quando uma tabela falha (registra o erro e continua nas outras), para um SQL esquecido nunca travar o treino.

## Decisões minhas a confirmar
- Água pertence à permissão Nutrição; check-in a Dados de saúde.
- Sem favoritos de alimentos nesta versão.
- Metas digitadas pela pessoa, sem prescrição; "Sugerir" é estimativa rotulada.
- Base de alimentos de uma fonte oficial importada por script (TACO), com crédito na tela de Privacidade/Sobre.
- Texto de consentimento de medidas e nutrição provisório, **pendente de revisão jurídica**, como já está o resto.

## O que fica para o construtor
Escolha de ícones e pequenas animações, números exatos de espaçamento, textos de apoio dentro das telas, ordem dos alimentos de exemplo, forma exata dos gráficos, desde que sigam os desenhos e os tokens existentes.

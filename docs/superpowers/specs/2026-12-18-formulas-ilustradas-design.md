# Fórmulas ilustradas e "Seus números" em Corpo

Aprovado pelo dono em 18/12/2026 ("pode fazer igual sua ideia").

## Por quê
As Fórmulas ficavam escondidas (um cartão em Nutrição e um link no Perfil) e eram uma lista de números iguais.
O dono quer um lugar melhor e um visual ilustrado, com gráficos, que explique os números sozinho.

## O que muda
- **Lugar:** um painel "Seus números" entra em **Corpo**, logo abaixo do peso, com IMC, calorias para manter,
  proteína e água já calculados com o perfil. Tocar abre a tela completa (`/formulas`). Os atalhos de Nutrição e Perfil ficam.
- **Tela completa:** cada conta vira um cartão com um desenho:
  - IMC: velocímetro com as faixas da OMS coloridas e o ponteiro no valor.
  - Gasto de energia: barra dividida entre o que o corpo gasta em repouso e o que o movimento soma.
  - Calorias para o objetivo: três barras (emagrecer, manter, ganhar) com o gasto em repouso marcado; "Usar como meta" fica.
  - Proteína, carboidrato e gordura: anel com a divisão das calorias de manter.
  - Água: copos de 250 ml.
  - Frequência cardíaca: faixa de 50 a 100% da máxima com as zonas moderada e intensa.
  - % de gordura: régua com faixas de referência por sexo e o marcador no valor.
  - Carga máxima: barras de 100 a 60% com as repetições típicas de cada uma.
  - Tempo até o peso: linha do peso de hoje até a meta, com a data provável.
- **Como calculamos:** cada cartão tem um botão que abre a explicação (fórmula e limites). Tudo continua marcado como estimativa.
- **Animação:** uma só, na entrada (barras crescem, ponteiro gira), só transform e opacity, e nada se mexe com movimento reduzido.

## Abordagens
1. **SVG próprio, sem biblioteca (escolhida):** leve, combina com os gráficos que o app já tem (`ui/charts.tsx`, `Ring`), fácil de testar.
2. Biblioteca de gráficos (Recharts etc.): pesada para 9 desenhos simples e difícil de deixar no estilo de vidro.
3. Imagens prontas: não mudam com os números da pessoa.

## Limites
- Nada salva sem toque ("Usar como meta" é a única gravação).
- Sem palavras como "IA"; sem promessa de saúde; faixas de % de gordura são referência geral (ACE), marcadas como tal.
- Paleta limão; cores das faixas: ciano (abaixo), limão (adequado), laranja (acima), coral (bem acima).

## Fica com quem constrói
Tamanhos, espaçamentos e o texto exato das legendas.

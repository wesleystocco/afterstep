# Fórmulas ilustradas — plano

**Spec:** docs/superpowers/specs/2026-12-18-formulas-ilustradas-design.md
**Execução:** no próprio fluxo (o dono deu autonomia para seguir sozinho).

## Tarefa 1: contas dos desenhos (`src/formulas/visuals.ts`, teste `visuals.test.ts`)
- `gaugeAngle(value, min, max): number` de -90 a 90 graus, limitado nas pontas.
- `BMI_BANDS` de 15 a 40: [15,18.5) ciano, [18.5,25) limão, [25,30) laranja, [30,40] coral.
- `FAT_BANDS: Record<Sex, Array<{ from: number; to: number; label: string }>>` (ACE): mulher 10/14/21/25/32/45, homem 2/6/14/18/25/40.
- `macroSplit(kcal, kg)`: gramas e % das calorias a partir de `suggestGoals`.
- `glasses(ml)`: copos de 250 ml, arredondado para cima.
- `LOAD_TABLE = [[100,1],[90,4],[80,8],[70,12],[60,15]]` e `loadsFor(oneRm)`.
- `goalDate(today, weeks)`: data provável.
- Testes com valores exatos (bordas do velocímetro, 21,4 de IMC no ponto certo, 2.450 ml = 10 copos, datas).

## Tarefa 2: desenhos (`src/formulas/charts.tsx`, teste em `FormulasScreen.test.tsx`)
Componentes SVG com `role="img"` e `aria-label` dizendo o valor: `BmiGauge`, `EnergyBar`, `CalorieBars`, `MacroRing`,
`WaterGlasses`, `HeartZones`, `FatScale`, `LoadBars`, `GoalLine`.

## Tarefa 3: tela completa redesenhada (`FormulasScreen.tsx`, `formulas.css`)
Cartões com desenho, botão "Como calculamos" (aria-expanded) com a nota; testes existentes continuam passando
e ganham: o velocímetro anuncia o IMC; "Como calculamos" abre a explicação.

## Tarefa 4: "Seus números" em Corpo (`src/formulas/NumbersPanel.tsx`, `BodyScreen.tsx`)
Painel compacto com IMC (velocímetro pequeno), kcal para manter, proteína e água, link "Ver todas as contas".
Mostra só o que dá para calcular; sem sexo ou idade, pede para completar o Sobre você. Teste em `BodyScreen` ou próprio.

## Tarefa 5: conferir no navegador (375 e 1440 px), suíte, tsc, build sem segredos, Vercel.

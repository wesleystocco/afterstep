# AFTERSTEP para academias

O aluno ganha um app de treino que se ajusta sozinho. O professor acompanha quem pediu acompanhamento e manda fichas. O dono vê a academia em números, com a marca dele no app, sem ver nada da saúde de ninguém.

Este documento separa o que **já funciona** do que **ainda não existe**. Só venda a primeira lista.

## Os três lados

| Quem | O que faz no app | Onde |
|---|---|---|
| Aluno | Entra pelo código ou QR da academia, treina com a ficha do dia (carga sugerida pela última sessão, pausa, volta de pausa), registra água, check-in de bem-estar, medidas e alimentação (base TACO e ~110 comidas e bebidas do dia a dia, bebidas em ml, sem internet), vê evolução, recordes e conquistas. Faz check-in na recepção lendo o QR. Escolhe se compartilha os treinos com os professores e pode sair da academia quando quiser. | Perfil → Academia |
| Professor | Vê só os alunos que ligaram o compartilhamento: treinos dos últimos 30 dias, últimas sessões (data, ficha, séries, maior carga). Envia uma ficha pronta para o aluno, que aparece no Treino marcada como "do professor", e um cardápio de exemplo (não é prescrição). Atende um aluno por vez no dia: outro professor vê "Fulano está atendendo hoje". | Academia → Área do professor |
| Dono | Engajamento (quantos membros usaram o app no período), vagas do plano, treinos, check-ins, novos membros, horários e dias de pico, lista de quem sumiu há 14 dias ou mais, transformar aluno em professor, remover membro, trocar nome, cor e logo, QR da recepção para imprimir, trocar o código se vazar. | Academia → Painel da academia |

O administrador da plataforma (você) cria cada academia no Admin → Academias e escolhe o plano. Sai um convite de dono de 1 uso: a pessoa se cadastra com ele e vira dona só daquela academia. O dono cria os convites de professor e de aluno; o professor, só os de aluno.

Se o dono também dá aula, ele usa uma segunda conta como professor: a conta de dono nunca abre os treinos dos alunos.

## O que o dono nunca vê

Cargas, medidas, peso, alimentação, check-in de bem-estar e qualquer dado de saúde. O banco recusa, não é só a tela que esconde: as funções do painel devolvem apenas contagens, nomes, datas e papéis. O professor vê treinos só de quem ligou o compartilhamento, e o aluno pode desligar a qualquer hora.

## Marca própria

Nome, paleta e logo mudam sem gerar outro app: o aluno vê a cor da academia em todos os botões, gráficos e destaques assim que o app sincroniza. São 8 paletas prontas, todas legíveis no fundo escuro. A logo é enviada pelo próprio painel e reduzida no aparelho; sem logo, o app usa a inicial do nome.

## Planos

O limite é de alunos cadastrados na academia; professores e dono não contam.

| Plano | Alunos | Mensal |
|---|---|---|
| Start | até 100 | R$ 297 |
| Pro | até 300 | R$ 497 |
| Business | até 500 | R$ 697 |
| Enterprise | até 1.000 | R$ 997 |

Implantação: R$ 2.500 a R$ 4.000, conforme o tamanho (cadastro da academia, marca, QR impresso, treinamento de uma hora com a recepção e os professores). Contrato de 12 meses.

Quando a academia chega ao limite, o próximo aluno vê "A academia atingiu o limite de alunos do plano" e não entra; ninguém é removido.

## Ainda não existe (não prometer)

- App nas lojas (hoje é PWA: instala pelo navegador, funciona sem internet).
- Vídeos dos exercícios, agendamento de aulas, cobrança e catraca.
- Chat entre professor e aluno.
- Avaliação física pelo professor, anamnese e PAR-Q+ (dependem de revisão jurídica, porque são dados de saúde).
- Relatório em PDF para o dono e várias unidades sob uma mesma marca.

## LGPD, em resumo

- O aluno aceita os termos ao se cadastrar; medidas e alimentação têm consentimento próprio e podem ser desligados.
- Compartilhar treinos com professores é opcional e começa desligado.
- O aluno pode sair da academia e apagar a conta pelo app; os dados dele saem junto.
- A academia é controladora dos dados de cadastro que ela pede; a plataforma é operadora. Isso precisa estar no contrato, revisado por um advogado antes da primeira venda.

## Para implantar uma academia

1. A pessoa dona cria conta no app com um convite seu.
2. Admin → Academias → Nova academia: nome, plano e a conta do dono. O app mostra o código.
3. O dono abre Academia → Painel → Marca e coloca cor e logo; em Recepção, imprime o QR.
4. Os alunos leem o QR: quem não tem conta se cadastra com o código já preenchido e entra direto na academia.

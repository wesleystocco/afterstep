# Perfil completo, treino por sexo e idade, fórmulas e 5 mil alimentos

Aprovado pelo dono em 18/12/2026 ("pode seguir com isso... faça agora, vc tem minha permissão para continuar sozinho").

## Por quê

O treinador hoje trata todo mundo igual: não sabe sexo, idade, condicionamento nem hábitos. A nutrição tem cerca de 330 alimentos e não conhece os pratos da mesa brasileira. O dono quer que o app pergunte isso a todos (também a quem já tem conta, sem apagar nada) e que o treino e as contas mudem com as respostas.

## O que muda

1. **Perfil novo ("Sobre você")**: sexo (Mulher/Homem), ano de nascimento, condicionamento (três perguntas simples viram baixo, médio ou alto), foco do treino (Inferiores, Superiores, Equilibrado; começa em Inferiores para mulher e Superiores para homem), altura e peso (com a permissão Medidas, explicada no passo) e hábitos (fuma? bebe com frequência?) com a permissão Dados de saúde, sempre com "Prefiro não dizer".
2. **Quem já tem conta** vê o mesmo passo uma vez ao abrir o app, com os dados atuais já preenchidos. Nada é apagado.
3. **Treinador**: sexo mexe em repetições, descanso e carga inicial; foco mexe na divisão das fichas; idade mexe em descanso, séries, carga inicial e escolha de máquinas; condicionamento mexe no volume; fumo e álcool deixam o aeróbico começar mais leve e explicam a recuperação. Tudo aparece em "Por que assim".
4. **Exercícios**: de 33 para cerca de 120, com muitos de glúteos, em casa, cabo e máquina. Fotos dos cards seguem o foco.
5. **Fórmulas**: IMC, TMB (Mifflin-St Jeor), gasto diário, déficit e superávit, proteína e água por dia, % de gordura (Marinha dos EUA), frequência cardíaca máxima e zonas (Tanaka), carga máxima estimada (Epley) e tempo até a meta. Sempre como estimativa.
6. **Alimentos**: cerca de 5 mil em português (TACO completa, IBGE POF 2008–2009, seleção traduzida da USDA SR Legacy, pratos brasileiros estimados do kit do dono e outros), com fonte; carregados só na Nutrição, funcionam sem internet.

## Limites

- Nada de "IA" nos textos, nenhuma promessa de saúde; fórmulas e pratos dizem que são estimativas.
- Fumo e álcool são dado de saúde: só com a permissão Dados de saúde, opcionais, e não aparecem para academia, professor ou admin.
- Sexo e ano de nascimento não aparecem para academia nem admin.
- Abordagens consideradas para os alimentos: só tabelas brasileiras (~2,6 mil, não chega a 5 mil); USDA inteira em inglês (nomes inúteis para o público); escolhida: brasileiras + USDA traduzida por dicionário, descartando o que não traduz por inteiro.

## Plano (ordem de entrega, cada parte testada e enviada)

1. Migração 0014: colunas `sex`, `birth_year`, `fitness`, `habits` em `profiles`; tipos, sincronização (só com o banco pronto; sem as colunas o perfil espera).
2. Passo "Sobre você" no cadastro e para quem já tem conta; Perfil mostra e edita.
3. Treinador: `PlanInput` ganha sexo, idade, condicionamento, foco e hábitos; aeróbico idem.
4. Migração 0014 também insere os exercícios novos; razões de carga inicial por sexo e idade.
5. Tela Fórmulas.
6. Base de alimentos: script de geração, arquivo carregado sob demanda, busca.
7. Revisão: recomendações de nutrição, vídeos, imagens, ícones.
8. SQL para o dono (TUDO.sql e marcação de Wesley e Maria Laura), Vercel, relatório.

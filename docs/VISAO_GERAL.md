# AFTERSTEP em uma página

Para o dono do projeto: onde está cada coisa, o que já funciona e o que só você pode decidir. Os detalhes ficam no `README.md` (técnico) e no `docs/AUTOMATICO.md` (histórico e decisões).

## Onde está

| O quê | Onde |
|---|---|
| Site principal | https://afterstep-app.vercel.app (atualizado à mão; veja "Publicar" abaixo). O antigo afterstep-eta.vercel.app continua valendo |
| Cópia automática | https://wesleystocco.github.io/afterstep/ (publica sozinha a cada mudança na `main`) |
| Código | github.com/wesleystocco/afterstep (público: nunca pôr senha nem chave secreta) |
| Banco de dados | Supabase, projeto `eaohpslorhfwujeupwxw` |
| Trabalho novo | ramo `etapa-4-progressao`; entra na `main` só com o seu OK |

## O que o app já faz

- **Treino que se ajusta sozinho**, por regras de treinador: sobe, mantém ou baixa a carga e sempre diz o porquê.
- **Montar meu treino**: a semana inteira a partir do objetivo, dias, tempo, local e físico.
- **Hábitos**: água, check-in de bem-estar, medidas, nutrição com comidas do dia a dia, bebidas em ml e cardápio de exemplo.
- **Evolução**: gráficos, recordes, conquistas e o Rewind do mês e do ano em imagem.
- **Academias com a marca delas**: aluno, professor e dono, cada um vendo só o que pode (planos e preços em `docs/COMERCIAL.md`).
- **Funciona sem internet** e sincroniza sozinho quando volta.
- **Ajuda dentro do app**: Perfil → Como o app funciona.

## Como eu confiro antes de publicar

1. Mais de 700 testes automáticos (`npm test`) e a checagem de tipos.
2. Os testes de segurança contra o Supabase real (`npm run test:rls`): quem é de fora não lê dado de ninguém; o dono da academia não vê carga, medidas, nutrição nem check-in.
3. Olho as telas no navegador, no tamanho de celular (375 px) e de computador (1440 px).
4. Confiro que o site gerado não leva nenhuma chave secreta.

## Publicar

- **GitHub Pages:** juntar o ramo na `main` (com o seu OK) publica sozinho.
- **Vercel:** hoje eu publico pela linha de comando do seu computador. Para ficar automático, ligue o GitHub na Vercel (passo a passo em `docs/AUTOMATICO.md`, seção "Precisa do dono").

## Só você pode fazer ou decidir

**Para vender para academias**
- Revisão de um advogado: termos, política de privacidade e contrato com a academia (ela controla os dados, a plataforma opera).
- Professor mandando cardápio: no Brasil, prescrever dieta é do nutricionista. O app chama de "exemplo" e manda procurar um; vale confirmar com o advogado.
- Criar a primeira academia em Perfil → Painel de administrador → Academias.

**Para o app**
- Juntar na `main` o trabalho de cada rodada (o GitHub Pages publica sozinho em seguida).
- "Esqueci a senha" precisa de um serviço de e-mail próprio no Supabase (Resend, Brevo ou similar); o e-mail padrão só entrega para a equipe do projeto.
- Ligar o GitHub na Vercel para publicar sozinho.
- Revogar o convite de teste quando abrir para mais gente.

**Regras de treino (com um profissional de educação física)**
- O físico ("gordura acumulada", IMC 30+) mudar repetições e descanso: o seu texto base diz para não usar; está ligado porque você pediu antes.
- Semana leve a cada tantas semanas: muda o plano de todo mundo.
- Os números provisórios: +2,5 kg e +1 kg por vez, 14 dias para "volta da pausa", percentuais do peso do corpo, limites dos avisos de nutrição.
- O botão "Aceitar" do Coach na HOME: a sessão já abre com a carga sugerida, tocando ou não. Ele só guarda a sugestão em "o que o app aprendeu" (Privacidade). Dá para tirar o botão e deixar só "Ajustar".

Cada decisão que tomei sozinho está listada, com o commit para desfazer, em `docs/AUTOMATICO.md` → "Para você revisar".

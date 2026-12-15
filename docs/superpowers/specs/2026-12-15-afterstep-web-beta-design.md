# AFTERSTEP — app web com contas (beta): desenho

Versão condensada do documento completo (Claude Doc "AFTERSTEP — Desenho do app web com contas (beta)").
Telas de referência: `docs/design/*.dc.html` (HTML com estilos inline; abrir no navegador ou ler o texto e os estilos).

## Intenção
App web instalável (PWA) para outras pessoas testarem no iPhone, Android e computador, cada uma com a própria conta e um código de convite. Funciona sem internet; o que foi registrado no aparelho vai para a nuvem quando a conexão volta. O dono tem conta de administrador.

## Metas
1. Pessoa convidada cria conta, instala o app e registra o primeiro treino sem ajuda.
2. Treino feito offline aparece depois no servidor, sem perda e sem duplicar.
3. Cada pessoa vê apenas os próprios dados.
4. O administrador desativa/exclui contas, gera/revoga convites e edita a biblioteca de exercícios, dentro do app.
5. Roda no Safari do iPhone, Chrome do Android e computador.

## Não-metas
App nativo, push, fotos, Body Scan, rede neural, pagamento, layout de tela larga (no computador o app aparece com largura de celular, centralizado), login social, recuperação de senha por e-mail.

## Anti-metas
Perder ou duplicar treino na sincronização; um testador ver dados de outro; chave de serviço do banco no código ou no navegador; administrador ler dados de saúde sem aviso.

## Abordagem escolhida
React + TypeScript + Vite, hospedado no GitHub Pages; Supabase (Auth, Postgres, RLS); dados locais em IndexedDB (Dexie); service worker (vite-plugin-pwa). Descartados: servidor NestJS próprio (atrasa o primeiro teste) e Firebase (foge do Postgres da arquitetura).

## Dados e sincronização
O aparelho é a fonte do que a pessoa vê. Toda gravação vai primeiro ao IndexedDB e marca a linha como pendente. O servidor aceita o mesmo registro várias vezes (upsert por UUID), numera cada alteração (`server_seq`) e o aparelho pede só o que veio depois do último número visto. Conflito: vale a edição mais recente (`updated_at`). Exclusão é marca (`deleted_at`). Sem internet: treino, fichas, histórico. Precisa de internet: primeiro login, cadastro, painel de administrador.

## Contas
Cadastro com e-mail, senha (mínimo 8) e convite. O banco valida o convite ao criar a conta. Confirmação por e-mail desligada. Papel `admin` por coluna em `profiles`; o primeiro administrador é promovido por SQL. O administrador vê contagens e datas, nunca treinos. Sair da conta apaga os dados locais só depois de enviar a fila (ou com confirmação explícita).

## Etapa 1 (este plano)
Estrutura, contas com convite, consentimento, onboarding (objetivo), HOME (treino de hoje + Coach), TRAIN (plano semanal, fichas, nova ficha, escolher exercício), sessão de treino (série, descanso, encerrar, descartar, resumo), Coach por regras (dupla progressão), sincronização, offline/PWA, perfil, painel de administrador, publicação no GitHub Pages.
Etapas 2 (água, nutrição, medidas, check-in, evolução) e 3 (privacidade completa, exportar/excluir, ajustes) vêm depois.

## Decisões do autor (a confirmar com o dono)
Somente pt-BR; kg/cm/L/g; conflito pela edição mais recente; administrador sem acesso a conteúdo; base de alimentos inicial pequena (etapa 2); regra do Coach com valores provisórios sem revisão de profissional.

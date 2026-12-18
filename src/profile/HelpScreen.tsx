import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon, type IconName } from '../ui/icons';
import { Screen } from '../ui/Screen';
import './help.css';

/**
 * "Como o app funciona": explica, em frases curtas, as regras que o app usa.
 * Os números aqui são os mesmos de src/coach/rules.ts (passo de carga, 14 dias de pausa) e de src/gym (quem vê o quê).
 */
type TopicId = 'carga' | 'montar' | 'offline' | 'nutricao' | 'academia' | 'dados';

function Topic({ id, open, icon, title, children }: { id: TopicId; open: TopicId | null; icon: IconName; title: string; children: ReactNode }) {
  return (
    <details className="help__topic" data-testid="help-topic" id={`ajuda-${id}`} open={open === id || undefined}>
      <summary>
        <span className="help__icon" aria-hidden="true"><Icon name={icon} size={20} weight="duotone" /></span>
        {title}
      </summary>
      <div className="help__body">{children}</div>
    </details>
  );
}

export function HelpScreen() {
  // "/ajuda?abrir=carga" já abre o tópico (o cartão do Coach na HOME leva para lá).
  const open = (useSearchParams()[0].get('abrir') as TopicId | null) ?? null;
  return (
    <Screen title="Como o app funciona" className="help">
      <p className="help__lead">
        O AFTERSTEP segue regras fixas, escritas a partir do que um treinador faria. Ele não adivinha: cada sugestão tem um motivo,
        e você pode tocar nela durante o treino para ler qual foi.
      </p>

      <Topic id="carga" open={open} icon="dumbbell" title="Como a carga muda">
        <ul>
          <li><strong>Sobe</strong> quando você fecha todas as séries no topo das repetições e ainda sobra fôlego: +2,5 kg em barra, máquina e cabo; +1 kg no halter.</li>
          <li><strong>No peso do corpo</strong> sobe uma repetição por vez. Quando ficar fácil demais, a ficha oferece uma versão mais difícil do exercício.</li>
          <li><strong>Mantém</strong> enquanto você ainda não chegou no topo. É o caso mais comum, e está tudo certo.</li>
          <li><strong>Baixa uns 10%</strong> só depois de duas vezes seguidas abaixo do mínimo. Uma vez ruim não muda nada.</li>
          <li><strong>Volta mais leve</strong> se você passou 14 dias ou mais sem o exercício.</li>
          <li>Se no check-in do dia você disse que dormiu mal, está sem energia ou com dor forte, a sugestão é manter a carga de hoje.</li>
        </ul>
      </Topic>

      <Topic id="montar" open={open} icon="sparkle" title="Montar meu treino">
        <p>
          Você escolhe o objetivo, os dias por semana, o tempo de treino e onde treina. O app monta as fichas, o aeróbico da semana e
          mostra o porquê de cada escolha. A primeira carga de um exercício novo sai do seu peso, se você registrou.
        </p>
        <p>Depois de 4 semanas, a HOME sugere refazer o plano. <Link to="/treino/montar">Abrir Montar meu treino</Link></p>
      </Topic>

      <Topic id="offline" open={open} icon="wifi-off" title="Sem internet">
        <p>
          Tudo o que você registra fica salvo primeiro no aparelho, e o treino funciona no modo avião. Quando a internet volta, o app
          envia sozinho. O selo no topo mostra o estado: "Sincronizado", "na fila" ou "Offline".
        </p>
        <p>Não limpe os dados do navegador enquanto houver itens na fila: eles ainda não chegaram ao servidor.</p>
      </Topic>

      <Topic id="nutricao" open={open} icon="food" title="Nutrição">
        <p>
          As metas de calorias e proteína são suas: o botão Sugerir só faz uma estimativa. Comida é em gramas e bebida em ml, com
          porções prontas (lata, long neck, fatia). Comeu igual ontem? A refeição vazia mostra "Repetir de ontem".
        </p>
        <p>
          O <Link to="/nutricao/cardapio">Cardápio de exemplo</Link> é montado no aparelho a partir da sua meta e do seu orçamento.
          É um exemplo para inspirar, não uma prescrição; para um plano alimentar, procure um nutricionista.
        </p>
      </Topic>

      <Topic id="academia" open={open} icon="gym" title="Academia: quem vê o quê">
        <ul>
          <li>Você entra com o código ou o QR da recepção e faz check-in pelo app.</li>
          <li>O professor só vê seus treinos se você ligar "Compartilhar meus treinos com professores". Começa desligado.</li>
          <li>O dono da academia vê nomes, datas e contagens. O dono nunca vê carga, medidas, nutrição nem check-in.</li>
        </ul>
        <p><Link to="/academia">Abrir Academia</Link></p>
      </Topic>

      <Topic id="dados" open={open} icon="shield" title="Seus dados">
        <p>
          Check-in, medidas e nutrição ficam desligados até você permitir. Desligar para de gravar na hora e não apaga nada; apagar é
          separado. Você pode exportar tudo num arquivo ou excluir a conta.
        </p>
        <p><Link to="/privacidade">Abrir Privacidade e permissões</Link></p>
      </Topic>

      <p className="form-note help__note">
        O app não substitui um profissional de educação física ou de saúde. Sentiu dor no peito, tontura ou falta de ar fora do normal: pare o treino.
      </p>
    </Screen>
  );
}

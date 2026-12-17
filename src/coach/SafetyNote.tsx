import { Icon } from '../ui/icons';

/**
 * Aviso fixo de segurança. Não pergunta nada e não guarda nada: só diz quando parar.
 * Base: docs/BASE_TREINADOR.md, sinais de alerta durante o exercício.
 */
export function SafetyNote({ open = false }: { open?: boolean }) {
  return (
    <details className="safety" aria-label="Quando parar" open={open}>
      <summary><Icon name="alert" size={16} />Quando parar</summary>
      <p>
        Pare o treino se sentir dor no peito, tontura, falta de ar fora do normal ou coração muito acelerado ou irregular.
        Se não passar com descanso, procure atendimento médico.
      </p>
      <p>Dor forte ou pontada numa articulação também é sinal para parar aquele exercício.</p>
    </details>
  );
}

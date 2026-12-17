import type { SessionData } from './stats';

export interface Badge {
  id: string;
  title: string;
  text: string;
  done: boolean;
  /** "3 de 10" nos contadores ainda abertos. */
  progress?: string;
}

const mondayKey = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime();
const WEEK = 7 * 86_400_000;

/** Maior sequência de semanas seguidas (segunda a domingo) com pelo menos um treino. */
function longestWeekRun(sessions: SessionData[]): number {
  const weeks = [...new Set(sessions.map((s) => mondayKey(s.startedAt)))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < weeks.length; i++) {
    // Diferença em dias arredondada: horário de verão pode mudar a semana em uma hora.
    run = i > 0 && Math.round((weeks[i] - weeks[i - 1]) / WEEK) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/** Algum treino passou a melhor carga anterior de um exercício (a primeira vez não conta). */
function hasRecord(sessions: SessionData[]): boolean {
  const best = new Map<string, number>();
  for (const s of [...sessions].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime())) {
    const maxima = new Map<string, number>();
    for (const x of s.sets) maxima.set(x.exerciseId, Math.max(maxima.get(x.exerciseId) ?? 0, x.load));
    for (const [id, load] of maxima) {
      const prev = best.get(id);
      if (prev !== undefined && load > prev) return true;
      best.set(id, Math.max(prev ?? 0, load));
    }
  }
  return false;
}

const counter = (id: string, goal: number, count: number): Badge => ({
  id, title: `${goal} treinos`, text: `Concluir ${goal} treinos.`, done: count >= goal,
  progress: count >= goal ? undefined : `${count} de ${goal}`,
});

/**
 * Conquistas calculadas no aparelho, só com o que já existe (treinos e, com permissão, o peso).
 * bodyKg null: o selo do peso do corpo nem aparece.
 */
export function achievements(sessions: SessionData[], bodyKg: number | null): Badge[] {
  const n = sessions.length;
  const weeks = longestWeekRun(sessions);
  const top = Math.max(0, ...sessions.flatMap((s) => s.sets.map((x) => x.load)));
  const list: Badge[] = [
    { id: 'primeiro-treino', title: 'Primeiro treino', text: 'Concluir o primeiro treino.', done: n >= 1 },
    counter('treinos-10', 10, n),
    counter('treinos-50', 50, n),
    counter('treinos-100', 100, n),
    {
      id: 'quatro-semanas', title: '4 semanas seguidas', text: 'Treinar pelo menos uma vez por semana, 4 semanas seguidas.',
      done: weeks >= 4, progress: weeks >= 4 ? undefined : `${weeks} de 4`,
    },
    { id: 'primeiro-recorde', title: 'Primeiro recorde', text: 'Passar a sua melhor carga em algum exercício.', done: hasRecord(sessions) },
  ];
  if (bodyKg) {
    list.push({ id: 'peso-do-corpo', title: 'O próprio peso', text: 'Levantar o peso do seu corpo em algum exercício.', done: top >= bodyKg });
  }
  // Conquistados primeiro, na ordem da lista.
  return [...list.filter((b) => b.done), ...list.filter((b) => !b.done)];
}

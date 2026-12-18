export const DAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const DAY_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
/** Monday first. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const SHORT: Record<string, string> = {
  superior: 'Sup', inferior: 'Inf', empurrar: 'Emp', puxar: 'Pux', pernas: 'Pern', 'corpo todo': 'Corpo',
};

/** Nome curto para a faixa da semana: "Superior A" vira "Sup A". Nomes de até 5 letras ficam como estão. */
export function shortRoutineName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length <= 5) return trimmed;
  // "Treino B" virava "Trei B": a palavra genérica não diz nada, o que vem depois dela sim.
  const rest = trimmed.replace(/^(treino|ficha)\s+((de|do|da)\s+)?/i, '');
  if (rest && rest !== trimmed) return shortRoutineName(rest.charAt(0).toUpperCase() + rest.slice(1));
  const words = trimmed.split(/\s+/);
  const last = words[words.length - 1];
  const suffix = words.length > 1 && /^[A-Z0-9]$/i.test(last) ? last : '';
  const body = (suffix ? words.slice(0, -1) : words).join(' ');
  const head = SHORT[body.toLowerCase()] ?? (body.length <= 5 ? body : words[0].slice(0, 4));
  return suffix ? `${head} ${suffix}` : head;
}

/** Desenho de equipamento usado no resumo do treino e nos cards de ficha. */
export type Gear = 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight' | 'kettlebell' | 'plate';

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Do nome do equipamento no catálogo (Barra, Halteres, Cabo, Máquina, Peso do corpo) para o desenho. */
export function gearOf(equipment: string | null | undefined): Gear {
  const e = plain(equipment ?? '');
  if (/halter/.test(e)) return 'dumbbell';
  if (/^barra|barbell/.test(e)) return 'barbell';
  if (/cabo|polia|crossover/.test(e)) return 'cable';
  if (/maquina|smith|leg press/.test(e)) return 'machine';
  if (/peso do corpo|corporal|bodyweight/.test(e)) return 'bodyweight';
  if (/kettlebell/.test(e)) return 'kettlebell';
  return 'plate';
}

/** O equipamento que o treino mais usou (uma entrada por série); empate fica com o que apareceu primeiro. */
export function dominantGear(perSet: Array<string | null | undefined>): Gear {
  const count = new Map<Gear, number>();
  for (const e of perSet) {
    const g = gearOf(e);
    if (g !== 'plate') count.set(g, (count.get(g) ?? 0) + 1);
  }
  let best: Gear = 'plate';
  let n = 0;
  for (const [g, c] of count) if (c > n) { best = g; n = c; }
  return best;
}

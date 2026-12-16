import type { Exercise } from '../db/types';

/** Biblioteca de exercícios igual à do banco (0001_init.sql), para testes. */
const LIB: Array<[string, string, string]> = [
  ['supino-reto', 'Peito', 'Barra'], ['supino-inclinado', 'Peito', 'Halteres'], ['supino-maquina', 'Peito', 'Máquina'],
  ['crucifixo', 'Peito', 'Halteres'], ['crossover', 'Peito', 'Cabo'], ['flexao', 'Peito', 'Peso do corpo'],
  ['remada-curvada', 'Costas', 'Barra'], ['puxada-frontal', 'Costas', 'Máquina'], ['remada-baixa', 'Costas', 'Cabo'],
  ['remada-unilateral', 'Costas', 'Halter'], ['barra-fixa', 'Costas', 'Peso do corpo'],
  ['desenvolvimento', 'Ombros', 'Halteres'], ['elevacao-lateral', 'Ombros', 'Halteres'], ['elevacao-frontal', 'Ombros', 'Halteres'],
  ['face-pull', 'Ombros', 'Cabo'], ['rosca-direta', 'Bíceps', 'Barra'], ['rosca-martelo', 'Bíceps', 'Halteres'],
  ['triceps-corda', 'Tríceps', 'Cabo'], ['triceps-testa', 'Tríceps', 'Barra'], ['mergulho-banco', 'Tríceps', 'Peso do corpo'],
  ['agachamento-livre', 'Pernas', 'Barra'], ['agachamento-bulgaro', 'Pernas', 'Halteres'], ['leg-press', 'Pernas', 'Máquina'],
  ['stiff', 'Posterior', 'Barra'], ['cadeira-extensora', 'Pernas', 'Máquina'], ['mesa-flexora', 'Posterior', 'Máquina'],
  ['cadeira-abdutora', 'Glúteos', 'Máquina'], ['afundo', 'Pernas', 'Halteres'], ['elevacao-pelvica', 'Glúteos', 'Barra'],
  ['panturrilha-em-pe', 'Panturrilha', 'Máquina'], ['panturrilha-sentado', 'Panturrilha', 'Máquina'],
  ['abdominal', 'Core', 'Peso do corpo'], ['prancha', 'Core', 'Peso do corpo'],
];
export const library: Exercise[] = LIB.map(([slug, muscle_group, equipment], i) => ({
  id: `x-${slug}`, slug, name: slug, muscle_group, equipment, updated_at: '', deleted_at: null, server_seq: i + 1,
}));

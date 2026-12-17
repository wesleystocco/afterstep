import type { Activity, Goal } from '../db/types';

/** Objetivos que o app sabe atender hoje (cadastro, Perfil e Montar meu treino usam esta lista). */
export const GOAL_OPTIONS: Array<{ value: Goal; title: string; text: string }> = [
  { value: 'hipertrofia', title: 'Hipertrofia', text: 'Ganhar massa muscular' },
  { value: 'forca', title: 'Força', text: 'Levantar cargas cada vez maiores' },
  { value: 'emagrecimento', title: 'Reduzir gordura', text: 'Força e aeróbico juntos, sem dieta pronta' },
  { value: 'condicionamento', title: 'Condicionamento', text: 'Mais fôlego e resistência' },
  { value: 'saude', title: 'Saúde geral', text: 'Manter-se ativo e bem disposto' },
];

export const goalTitle = (g: Goal): string => GOAL_OPTIONS.find((o) => o.value === g)?.title ?? g;

/** Atividades aeróbicas para escolher (a ordem de toque vira a ordem de preferência). */
export const ACTIVITY_OPTIONS: Array<{ value: Activity; label: string }> = [
  { value: 'caminhada', label: 'Caminhada' },
  { value: 'bicicleta', label: 'Bicicleta' },
  { value: 'corrida', label: 'Corrida' },
  { value: 'natacao', label: 'Natação' },
  { value: 'eliptico', label: 'Elíptico' },
  { value: 'danca_luta', label: 'Dança ou luta' },
  { value: 'esporte', label: 'Esporte com bola' },
];

import casa from '../assets/photos/casa.webp';
import corpoTodo from '../assets/photos/corpo-todo.webp';
import empurrar from '../assets/photos/empurrar.webp';
import entrada from '../assets/photos/entrada.webp';
import pernas from '../assets/photos/pernas.webp';
import puxar from '../assets/photos/puxar.webp';
import superior from '../assets/photos/superior.webp';
import type { TrainPlace } from '../db/types';

export type PhotoKey = 'puxar' | 'empurrar' | 'pernas' | 'superior' | 'corpo-todo' | 'casa' | 'entrada';

const URLS: Record<PhotoKey, string> = {
  puxar, empurrar, pernas, superior, 'corpo-todo': corpoTodo, casa, entrada,
};

/** Fotos do Unsplash (licença gratuita), aprovadas pelo dono do app em 16/12/2026. */
export const PHOTO_CREDITS: Array<{ key: PhotoKey; author: string; url: string }> = [
  { key: 'puxar', author: 'Edgar Chaparro', url: 'https://unsplash.com/photos/sHfo3WOgGTU' },
  { key: 'empurrar', author: 'Anastase Maragos', url: 'https://unsplash.com/photos/XxD_wt6lDpc' },
  { key: 'pernas', author: 'Galina Bogdanova', url: 'https://unsplash.com/photos/xsKw28cW_g0' },
  { key: 'superior', author: 'Sayo Garcia', url: 'https://unsplash.com/photos/u78KtPdMOeE' },
  { key: 'corpo-todo', author: 'Redd Francisco', url: 'https://unsplash.com/photos/t9DxAo7VOCg' },
  { key: 'casa', author: 'Meagan Stone', url: 'https://unsplash.com/photos/kC5KL_iUpL4' },
  { key: 'entrada', author: 'Redd Francisco', url: 'https://unsplash.com/photos/SGn2nBrgPeE' },
];

export const photoUrl = (key: PhotoKey) => URLS[key];

const BY_NAME: Array<[RegExp, PhotoKey]> = [
  [/puxar|costas/i, 'puxar'],
  [/empurrar|peito/i, 'empurrar'],
  [/inferior|perna|gl[uú]teo/i, 'pernas'],
  [/superior|bra[cç]o|ombro/i, 'superior'],
  [/corpo todo|full ?body/i, 'corpo-todo'],
];
const BY_MUSCLE: Record<string, PhotoKey> = {
  Costas: 'puxar', 'Bíceps': 'puxar',
  Peito: 'empurrar', 'Tríceps': 'empurrar', Ombros: 'superior',
  Pernas: 'pernas', 'Glúteos': 'pernas', Posterior: 'pernas', Panturrilha: 'pernas',
};

/** Qual foto combina com a ficha: casa primeiro, depois o nome, depois o músculo mais treinado. */
export function photoKey({ name, place, muscles = [] }: { name: string; place?: TrainPlace | null; muscles?: string[] }): PhotoKey {
  if (place === 'casa') return 'casa';
  const hit = BY_NAME.find(([re]) => re.test(name));
  if (hit) return hit[1];
  return BY_MUSCLE[muscles[0]] ?? 'corpo-todo';
}

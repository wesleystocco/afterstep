import { getMeta, setMeta } from '../db/local';
import { supabase } from '../lib/supabase';
import { serverLacks } from '../sync/engine';

export type GymRole = 'student' | 'coach' | 'owner';

/** A academia da pessoa, como o servidor devolve em my_gym_info (uma por pessoa). */
export interface MyGym {
  id: string;
  name: string;
  brand_color: string;
  logo_url: string | null;
  role: GymRole;
  share_training: boolean;
  /** Só para dono e professor. */
  join_code: string | null;
  /** Só para o dono. */
  plan: string | null;
  seat_limit: number | null;
  /** Paleta escolhida pelo dono (0011). Ausente em academias de antes das paletas. */
  palette?: string | null;
}

export const ROLE_LABEL: Record<GymRole, string> = { student: 'Aluno', coach: 'Professor', owner: 'Dono' };

/**
 * Paletas prontas para a academia: a cor principal troca o verde-limão (botões, destaques, brilho)
 * e o acento troca o lilás. Todas legíveis sobre o fundo escuro. As principais são as mesmas do servidor (palette_color, 0011).
 */
export interface Palette { key: string; name: string; main: string; accent: string }
export const PALETTES: Palette[] = [
  { key: 'lima', name: 'Lima', main: '#b7f34d', accent: '#c3b0ff' },
  { key: 'oceano', name: 'Oceano', main: '#48c9de', accent: '#9ff0e0' },
  { key: 'brasa', name: 'Brasa', main: '#ff9c55', accent: '#ffd6a0' },
  { key: 'uva', name: 'Uva', main: '#c3b0ff', accent: '#ff9ccf' },
  { key: 'ouro', name: 'Ouro', main: '#ffd23f', accent: '#ff9c55' },
  { key: 'rosa', name: 'Rosa', main: '#ff6b8a', accent: '#ffc2a8' },
  { key: 'menta', name: 'Menta', main: '#5ee6a8', accent: '#9fd8ff' },
  { key: 'gelo', name: 'Gelo', main: '#f3f4f5', accent: '#b9c4ff' },
];

/** A paleta da academia; academias antigas (só com brand_color) caem na paleta de mesma cor, ou na Lima. */
export function paletteOf(gym: { palette?: string | null; brand_color?: string | null } | null | undefined): Palette {
  return PALETTES.find((p) => p.key === gym?.palette)
    ?? PALETTES.find((p) => p.main === gym?.brand_color?.toLowerCase())
    ?? PALETTES[0];
}

export function hexToRgb(hex: string): string | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  return m ? m.slice(1).map((h) => parseInt(h, 16)).join(', ') : null;
}

function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contraste de pelo menos 7:1 com o fundo (#090a0c): texto na cor e texto escuro sobre a cor continuam legíveis. */
export function brandOk(hex: string): boolean {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  const l = luminance(rgb.split(', ').map(Number));
  const bg = luminance([9, 10, 12]);
  return (l + 0.05) / (bg + 0.05) >= 7;
}

/** Troca o verde-limão pela cor da academia; sem cor (ou cor ilegível) volta ao limão. */
export function applyBrand(hex: string | null, root: HTMLElement = document.documentElement): void {
  const rgb = hex && brandOk(hex) ? hexToRgb(hex) : null;
  if (hex && rgb) {
    root.style.setProperty('--lime', hex.toLowerCase());
    root.style.setProperty('--lime-rgb', rgb);
  } else {
    root.style.removeProperty('--lime');
    root.style.removeProperty('--lime-rgb');
  }
}

/** Pinta o app com a paleta da academia; sem academia, volta ao limão e lilás. */
export function applyPalette(gym: { palette?: string | null; brand_color?: string | null } | null, root: HTMLElement = document.documentElement): void {
  if (!gym) {
    applyBrand(null, root);
    root.style.removeProperty('--violet-light');
    return;
  }
  const p = paletteOf(gym);
  applyBrand(p.main, root);
  root.style.setProperty('--violet-light', p.accent);
}

export const cachedGym = async (): Promise<MyGym | null> => (await getMeta<MyGym | null>('gym')) ?? null;

/** Busca a academia no servidor e guarda no aparelho. Sem resposta, fica com o que já tinha. */
export async function refreshGym(): Promise<MyGym | null> {
  try {
    const { data, error } = await supabase.rpc('my_gym_info');
    if (error) return cachedGym();
    const gym = ((data as MyGym[] | null) ?? [])[0] ?? null;
    await setMeta('gym', gym);
    return gym;
  } catch {
    return cachedGym();
  }
}

const ERRORS: Record<string, string> = {
  gym_code_invalid: 'Código não encontrado. Confira com a recepção da academia.',
  plan_invalid: 'O cardápio não pôde ser enviado. Monte de novo e tente outra vez.',
  note_too_long: 'O recado pode ter até 280 letras.',
  already_in_gym: 'Você já faz parte de uma academia. Saia dela antes de entrar em outra.',
  gym_full: 'A academia chegou ao limite de alunos do plano. Avise a recepção.',
  owner_cannot_leave: 'O dono não pode sair da própria academia.',
  not_in_gym: 'Entre em uma academia antes de fazer check-in.',
  not_shared: 'Este aluno não compartilha os treinos com professores.',
  routine_not_found: 'Ficha não encontrada.',
  forbidden: 'Você não tem acesso a isso.',
  student_taken: 'Outro professor já está atendendo este aluno hoje. Amanhã ele fica livre de novo.',
  invite_invalid: 'Convite não vale mais: já foi usado, foi cancelado ou não existe.',
  role_invalid: 'Esse tipo de convite não pode ser criado aqui.',
};

export function gymErrorText(message: string): string {
  if (serverLacks(message)) return 'As academias ainda não foram ativadas no servidor.';
  const code = Object.keys(ERRORS).find((k) => message.includes(k));
  if (code) return ERRORS[code];
  if (/fetch|network|rede/i.test(message)) return 'Sem conexão. Tente de novo com internet.';
  return 'Não deu certo agora. Tente de novo.';
}

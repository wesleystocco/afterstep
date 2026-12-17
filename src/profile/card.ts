import type { Result } from '../admin/admin';
import { getMeta, setMeta } from '../db/local';
import { supabase } from '../lib/supabase';

/** O que outras pessoas da academia veem de você: foto, e do professor também apresentação e CREF. */
export interface PublicCard { avatar: string | null; bio: string | null; cref: string | null }

const EMPTY: PublicCard = { avatar: null, bio: null, cref: null };
/** Tamanho da foto enviada: 256 px resolve avatar e cabe folgado no limite do servidor. */
export const AVATAR_SIZE = 256;
/** Mesmo limite da coluna profiles.avatar (0011). */
export const AVATAR_MAX_CHARS = 150000;

export const cachedCard = async (): Promise<PublicCard> => ({ ...EMPTY, ...((await getMeta<PublicCard>('card')) ?? {}) });
export const rememberCard = (card: PublicCard) => setMeta('card', card);

export const isImageDataUrl = (s: string): boolean => /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s);

/** O quadrado do meio da foto (rosto costuma estar no centro). */
export function cropSquare(w: number, h: number): { sx: number; sy: number; side: number } {
  const side = Math.min(w, h);
  return { sx: Math.round((w - side) / 2), sy: Math.round((h - side) / 2), side };
}

/** Reduz a imagem no próprio aparelho e devolve data:image/webp (ou jpeg, se o navegador não gerar webp). */
export async function imageToDataUrl(file: Blob, size = AVATAR_SIZE, maxChars = AVATAR_MAX_CHARS, square = true): Promise<string> {
  const bmp = await createImageBitmap(file);
  const crop = square ? cropSquare(bmp.width, bmp.height) : { sx: 0, sy: 0, side: 0 };
  const scale = square ? size / crop.side : Math.min(1, size / Math.max(bmp.width, bmp.height));
  const w = square ? size : Math.round(bmp.width * scale);
  const h = square ? size : Math.round(bmp.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  if (square) ctx.drawImage(bmp, crop.sx, crop.sy, crop.side, crop.side, 0, 0, w, h);
  else ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  for (const q of [0.85, 0.7, 0.55]) {
    let out = canvas.toDataURL('image/webp', q);
    if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', q);
    if (out.length <= maxChars && isImageDataUrl(out)) return out;
  }
  throw new Error('image_too_big');
}

const ERR = (message: string): string =>
  /schema cache|does not exist|Could not find the function/i.test(message)
    ? 'O servidor ainda não aceita foto. Rode o supabase/TUDO.sql no Supabase.'
    : /fetch|network/i.test(message) ? 'Sem internet. A foto vai quando a conexão voltar; tente de novo.' : 'Não deu para salvar. Tente de novo.';

/**
 * Salva no servidor e guarda uma cópia no aparelho.
 * avatar: undefined mantém, '' tira, data:image/... troca. bio e cref vazios apagam.
 */
export async function saveCard(patch: Partial<PublicCard>): Promise<Result<PublicCard>> {
  const current = await cachedCard();
  const bio = patch.bio === undefined ? current.bio : (patch.bio ?? '').trim() || null;
  const cref = patch.cref === undefined ? current.cref : (patch.cref ?? '').trim() || null;
  if (patch.avatar && !isImageDataUrl(patch.avatar)) return { ok: false, error: 'Escolha uma imagem (foto JPG, PNG ou WebP).' };
  try {
    const { error } = await supabase.rpc('profile_set_card', { p_avatar: patch.avatar === undefined ? null : patch.avatar, p_bio: bio, p_cref: cref });
    if (error) return { ok: false, error: ERR(error.message) };
  } catch (e) {
    return { ok: false, error: ERR(e instanceof Error ? e.message : String(e)) };
  }
  const next: PublicCard = { avatar: patch.avatar === undefined ? current.avatar : patch.avatar || null, bio, cref };
  await rememberCard(next);
  return { ok: true, data: next };
}

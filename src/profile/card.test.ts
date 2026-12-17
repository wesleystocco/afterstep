import { getMeta, resetLocalData } from '../db/local';
import { cachedCard, cropSquare, isImageDataUrl, rememberCard, saveCard } from './card';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('../lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));

beforeEach(async () => {
  await resetLocalData();
  rpc.mockReset();
});

describe('foto e perfil público', () => {
  it('cuts the middle square of any photo', () => {
    expect(cropSquare(1200, 800)).toEqual({ sx: 200, sy: 0, side: 800 });
    expect(cropSquare(600, 900)).toEqual({ sx: 0, sy: 150, side: 600 });
    expect(cropSquare(500, 500)).toEqual({ sx: 0, sy: 0, side: 500 });
  });

  it('accepts only image data, never a link or a script', () => {
    expect(isImageDataUrl('data:image/webp;base64,AAAA')).toBe(true);
    expect(isImageDataUrl('data:image/jpeg;base64,AAAA')).toBe(true);
    expect(isImageDataUrl('data:text/html;base64,AAAA')).toBe(false);
    expect(isImageDataUrl('javascript:alert(1)')).toBe(false);
    expect(isImageDataUrl('https://x.com/a.png')).toBe(false);
  });

  it('saves photo, bio and CREF on the server and keeps a copy on the device', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    const r = await saveCard({ avatar: 'data:image/webp;base64,AAAA', bio: '  Hipertrofia  ', cref: '012345-g/sp' });
    expect(r.ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith('profile_set_card', { p_avatar: 'data:image/webp;base64,AAAA', p_bio: 'Hipertrofia', p_cref: '012345-g/sp' });
    expect(await cachedCard()).toEqual({ avatar: 'data:image/webp;base64,AAAA', bio: 'Hipertrofia', cref: '012345-g/sp' });
  });

  it('keeps the photo when only the text changes, and removes it with an empty string', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await rememberCard({ avatar: 'data:image/webp;base64,AAAA', bio: null, cref: null });
    await saveCard({ bio: 'Mobilidade' });
    expect(rpc).toHaveBeenLastCalledWith('profile_set_card', { p_avatar: null, p_bio: 'Mobilidade', p_cref: null });
    expect((await cachedCard()).avatar).toBe('data:image/webp;base64,AAAA');
    await saveCard({ avatar: '' });
    expect((await cachedCard()).avatar).toBeNull();
  });

  it('tells in plain words when there is no internet or the server is not ready', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'Could not find the function public.profile_set_card' } });
    const r = await saveCard({ bio: 'x' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/servidor ainda não/);
    expect(await getMeta('card')).toBeUndefined();
  });
});

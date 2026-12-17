import { getMeta, resetLocalData, setMeta } from '../db/local';
import { applyBrand, applyPalette, brandOk, gymErrorText, hexToRgb, PALETTES, paletteOf, refreshGym, type MyGym } from './gym';

const rpc = vi.fn();
vi.mock('../lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));

const gym: MyGym = {
  id: 'g1', name: 'Academia Forte', brand_color: '#ff9c55', logo_url: null, role: 'student',
  share_training: false, join_code: null, plan: null, seat_limit: null,
};

beforeEach(async () => {
  await resetLocalData();
  rpc.mockReset();
  document.documentElement.removeAttribute('style');
});

describe('brand colors', () => {
  it('turns a hex color into the rgb triple the CSS uses', () => {
    expect(hexToRgb('#B7F34D')).toBe('183, 243, 77');
    expect(hexToRgb('b7f34d')).toBeNull();
  });
  it('accepts only colors that stay readable on the dark background', () => {
    expect(brandOk('#b7f34d')).toBe(true);
    expect(brandOk('#ff9c55')).toBe(true);
    expect(brandOk('#1a237e')).toBe(false);
    expect(brandOk('azul')).toBe(false);
  });
  it('paints the app with the gym color and goes back to lime without one', () => {
    applyBrand('#ff9c55');
    const s = document.documentElement.style;
    expect(s.getPropertyValue('--lime')).toBe('#ff9c55');
    expect(s.getPropertyValue('--lime-rgb')).toBe('255, 156, 85');
    applyBrand('#1a237e');
    expect(s.getPropertyValue('--lime')).toBe('');
    applyBrand(null);
    expect(s.getPropertyValue('--lime-rgb')).toBe('');
  });
});

describe('paletas da academia', () => {
  it('every palette has a name, a main color and an accent, both legible on the dark background', () => {
    expect(PALETTES.map((p) => p.key)).toEqual(['lima', 'oceano', 'brasa', 'uva', 'ouro', 'rosa', 'menta', 'gelo']);
    for (const p of PALETTES) {
      expect(p.name.length).toBeGreaterThan(2);
      expect(brandOk(p.main)).toBe(true);
      expect(brandOk(p.accent)).toBe(true);
      expect(p.accent).not.toBe(p.main);
    }
  });
  it('matches the colors the server writes for each palette (0011, palette_color)', () => {
    const sql = { lima: '#b7f34d', oceano: '#48c9de', brasa: '#ff9c55', uva: '#c3b0ff', ouro: '#ffd23f', rosa: '#ff6b8a', menta: '#5ee6a8', gelo: '#f3f4f5' };
    for (const p of PALETTES) expect(p.main).toBe(sql[p.key as keyof typeof sql]);
  });
  it('finds the palette of a gym, also for gyms saved before palettes existed', () => {
    expect(paletteOf({ palette: 'brasa', brand_color: '#ff9c55' }).key).toBe('brasa');
    expect(paletteOf({ brand_color: '#48c9de' }).key).toBe('oceano');
    expect(paletteOf({ brand_color: '#123456' }).key).toBe('lima');
    expect(paletteOf(null).key).toBe('lima');
  });
  it('paints main and accent; without a gym the app goes back to lime and lilac', () => {
    const s = document.documentElement.style;
    applyPalette({ palette: 'oceano', brand_color: '#48c9de' });
    expect(s.getPropertyValue('--lime')).toBe('#48c9de');
    expect(s.getPropertyValue('--violet-light')).toBe(PALETTES[1].accent);
    applyPalette(null);
    expect(s.getPropertyValue('--lime')).toBe('');
    expect(s.getPropertyValue('--violet-light')).toBe('');
  });
});

describe('refreshGym', () => {
  it('stores the gym of the person on the device', async () => {
    rpc.mockResolvedValue({ data: [gym], error: null });
    expect(await refreshGym()).toEqual(gym);
    expect(await getMeta('gym')).toEqual(gym);
  });
  it('forgets the gym after leaving it', async () => {
    await setMeta('gym', gym);
    rpc.mockResolvedValue({ data: [], error: null });
    expect(await refreshGym()).toBeNull();
    expect(await getMeta('gym')).toBeNull();
  });
  it('keeps what it had when the server cannot answer', async () => {
    await setMeta('gym', gym);
    rpc.mockResolvedValue({ data: null, error: { message: 'Could not find the function public.my_gym_info in the schema cache' } });
    expect(await refreshGym()).toEqual(gym);
    rpc.mockRejectedValue(new Error('Failed to fetch'));
    expect(await refreshGym()).toEqual(gym);
  });
});

describe('gymErrorText', () => {
  it('explains each server answer in plain words', () => {
    expect(gymErrorText('gym_code_invalid')).toBe('Código não encontrado. Confira com a recepção da academia.');
    expect(gymErrorText('gym_full')).toBe('A academia chegou ao limite de alunos do plano. Avise a recepção.');
    expect(gymErrorText('Could not find the function public.join_gym(p_code) in the schema cache')).toBe('As academias ainda não foram ativadas no servidor.');
    expect(gymErrorText('Failed to fetch')).toBe('Sem conexão. Tente de novo com internet.');
  });
});

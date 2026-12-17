import { getMeta, resetLocalData, setMeta } from '../db/local';
import { applyBrand, brandOk, gymErrorText, hexToRgb, refreshGym, type MyGym } from './gym';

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

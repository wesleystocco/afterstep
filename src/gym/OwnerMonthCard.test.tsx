import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { MyGym } from './gym';
import { OwnerMonthCard } from './OwnerMonthCard';

const api = vi.hoisted(() => ({ gymOverview: vi.fn() }));
vi.mock('./api', () => api);

const gym = (role: MyGym['role']): MyGym => ({
  id: 'g1', name: 'Academia Forte', brand_color: '#ff9c55', logo_url: null, role,
  share_training: false, join_code: 'AB12CD34', plan: 'pro', seat_limit: 300,
});
const overview = {
  members: 200, students: 190, coaches: 4, new_members: 12, active: 150, workouts: 1420, checkins: 900,
  by_hour: Array.from({ length: 24 }, (_, h) => (h === 7 ? 50 : 1)), by_weekday: [0, 0, 0, 0, 0, 0, 0],
};

beforeEach(() => { api.gymOverview.mockReset(); api.gymOverview.mockResolvedValue({ ok: true, data: overview }); });

describe('OwnerMonthCard', () => {
  it('gives the owner the last 30 days at a glance, linking to the panel', async () => {
    render(<MemoryRouter><OwnerMonthCard gym={gym('owner')} /></MemoryRouter>);
    expect(await screen.findByText('75%')).toBeTruthy();
    expect(screen.getByText(/1\.420 treinos/)).toBeTruthy();
    expect(screen.getByText(/pico das 7h às 8h/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Academia Forte em 30 dias/ }).getAttribute('href')).toBe('/academia/painel');
    expect(api.gymOverview).toHaveBeenCalledWith(30);
  });
  it('shows nothing to students and asks the server for nothing', () => {
    const { container } = render(<MemoryRouter><OwnerMonthCard gym={gym('student')} /></MemoryRouter>);
    expect(container.textContent).toBe('');
    expect(api.gymOverview).not.toHaveBeenCalled();
  });
  it('stays hidden when the numbers cannot be loaded', async () => {
    api.gymOverview.mockResolvedValue({ ok: false, error: 'Sem internet.' });
    const { container } = render(<MemoryRouter><OwnerMonthCard gym={gym('owner')} /></MemoryRouter>);
    await Promise.resolve();
    expect(container.textContent).toBe('');
  });
});

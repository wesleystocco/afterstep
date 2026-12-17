import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { rememberGymCode } from '../../gym/pending';
import { Signup } from './Signup';

beforeEach(() => sessionStorage.clear());

describe('Signup', () => {
  it('fills in the gym code read from the front desk QR', () => {
    rememberGymCode('/academia/checkin/AB12CD34');
    render(<MemoryRouter><Signup /></MemoryRouter>);
    expect((screen.getByLabelText('Código de convite') as HTMLInputElement).value).toBe('AB12CD34');
    expect(screen.getByText(/Sua academia usa o AFTERSTEP/)).toBeTruthy();
  });
  it('starts empty without a QR', () => {
    render(<MemoryRouter><Signup /></MemoryRouter>);
    expect((screen.getByLabelText('Código de convite') as HTMLInputElement).value).toBe('');
  });
});

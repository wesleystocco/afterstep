import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { resetLocalData, setMeta } from '../db/local';
import { defaultConsent, saveProfile } from './profile';
import { ProfileScreen } from './ProfileScreen';

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
});

it('Perfil leads to the Privacidade screen instead of keeping its own switches', async () => {
  render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
  const link = await screen.findByRole('link', { name: /Privacidade e permissões/ });
  expect(link.getAttribute('href')).toBe('/privacidade');
  expect(screen.queryByRole('switch')).toBeNull();
});

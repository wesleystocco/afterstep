import { render, screen } from '@testing-library/react';
import { resetLocalData } from '../db/local';
import { InstallHint } from './InstallHint';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

beforeEach(async () => { await resetLocalData(); });
afterEach(() => vi.restoreAllMocks());

it('tells an iPhone user the three steps to install, starting in Safari', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE);
  render(<InstallHint />);
  const hint = await screen.findByRole('region', { name: 'Instalar no iPhone' });
  expect(hint.textContent).toContain('Safari');
  expect(hint.textContent).toContain('Compartilhar');
  expect(hint.textContent).toContain('Adicionar à Tela de Início');
});

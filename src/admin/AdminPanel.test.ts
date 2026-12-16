import { confirmMatches } from './AdminPanel';

describe('confirmMatches', () => {
  it('requires the exact e-mail, ignoring case and surrounding spaces', () => {
    expect(confirmMatches(' Ana@Teste.com ', 'ana@teste.com')).toBe(true);
    expect(confirmMatches('ana@teste', 'ana@teste.com')).toBe(false);
    expect(confirmMatches('', 'ana@teste.com')).toBe(false);
  });
});

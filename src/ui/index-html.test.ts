import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// O site roda em /afterstep/ no GitHub Pages e na raiz na Vercel: um caminho fixo quebra um dos dois
// (o iPhone fica sem ícone na tela de início).
it('index.html uses the base of the build, never a fixed /afterstep/ path', () => {
  const html = readFileSync(join(__dirname, '../../index.html'), 'utf8');
  expect(html).not.toMatch(/href="\/afterstep\//);
  expect(html).toContain('rel="apple-touch-icon" href="%BASE_URL%apple-touch-icon-180x180.png"');
});

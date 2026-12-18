import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Todo CSS do app carrega junto (src/routes.tsx): uma classe genérica definida em duas telas vaza de uma para a outra.
const cssFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? cssFiles(p) : p.endsWith('.css') ? [p] : [];
  });

it('the small pill .badge is defined in one place only', () => {
  const owners = cssFiles(join(__dirname, '..')).filter((f) => /(^|\n)\.badge\s*[{,]/.test(readFileSync(f, 'utf8')));
  expect(owners.map((f) => f.replace(/\\/g, '/').replace(/.*\/src\//, 'src/'))).toEqual(['src/train/train.css']);
});

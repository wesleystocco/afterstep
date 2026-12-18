import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Animação que roda sem parar e redesenha a tela (sombra, filtro, gradiente, altura) deixa o app lento,
// ainda mais atrás dos cards de vidro, que refazem o desfoque a cada quadro. Só transform e opacity
// a placa de vídeo move sem redesenhar.
const ALLOWED = new Set(['transform', 'opacity']);
// Exceções pequenas e conscientes: carregando (shimmer), um ponto do gráfico, uma linha tracejada.
const SMALL = new Set(['shimmer', 'dot-pulse', 'plan-flow']);

const cssFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? cssFiles(p) : p.endsWith('.css') ? [p] : [];
  });

it('continuous animations only move transform and opacity', () => {
  const css = cssFiles(join(__dirname, '..')).map((f) => readFileSync(f, 'utf8')).join('\n');
  const keyframes = new Map<string, string>();
  for (const m of css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g)) keyframes.set(m[1], m[2]);
  const infinite = new Set([...css.matchAll(/animation:\s*([\w-]+)[^;]*infinite/g)].map((m) => m[1]));
  const offenders = [...infinite].filter((name) => !SMALL.has(name)).flatMap((name) => {
    const props = [...(keyframes.get(name) ?? '').matchAll(/([\w-]+)\s*:/g)].map((m) => m[1]);
    return props.filter((p) => !ALLOWED.has(p)).map((p) => `${name}: ${p}`);
  });
  expect(offenders).toEqual([]);
});

it('keeps the background lights still behind the glass cards', () => {
  const css = readFileSync(join(__dirname, 'ambient.css'), 'utf8');
  expect(css).not.toMatch(/\.ambient__blob[^}]*animation/);
  expect(css).not.toMatch(/mix-blend-mode/);
});

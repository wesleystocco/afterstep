import { readdirSync, readFileSync } from 'node:fs';

// Função SQL abre e fecha com $$. Um $ sozinho quebra o arquivo inteiro no Supabase
// ("syntax error at or near $"), então cada migração é conferida aqui.
const dir = 'supabase/migrations';
const files = readdirSync(dir).filter((f) => f.endsWith('.sql'));

describe.each(files)('%s', (file) => {
  const sql = readFileSync(`${dir}/${file}`, 'utf8');
  it('never opens or closes a function with a single $', () => {
    const lonely = sql.split(/\r?\n/).map((line, i) => [i + 1, line] as const)
      .filter(([, line]) => /(^|[^$])\$(;|\s*$)/.test(line));
    expect(lonely).toEqual([]);
  });
  it('closes every $$ it opens', () => {
    expect((sql.match(/\$\$/g) ?? []).length % 2).toBe(0);
  });
});

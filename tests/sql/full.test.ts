import { readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { SYNC_TABLES } from '../../src/db/types';

// supabase/TUDO.sql é o arquivo único para colar no Supabase. Estes testes garantem que ele
// está em dia com as migrações e que o banco tem tudo o que o app chama.
const dir = 'supabase/migrations';
const migrations = readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
const allSql = migrations.map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n');

const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [`${d}/${e.name}`] : []));
const appCode = walk('src').map((f) => readFileSync(f, 'utf8')).join('\n');
const rpcs = [...new Set([...appCode.matchAll(/\.rpc\('([a-z_]+)'/g)].map((m) => m[1]))];

describe('o banco tem o que o app usa', () => {
  it.each(rpcs)('função %s existe em alguma migração', (name) => {
    expect(allSql).toMatch(new RegExp(`create (or replace )?function (public\\.)?${name}\\b`));
  });
  // A RLS de cada tabela é conferida no Postgres de verdade pela lista de conferência do TUDO.sql.
  it.each(SYNC_TABLES)('tabela sincronizada %s existe', (table) => {
    expect(allSql).toMatch(new RegExp(`create table (if not exists )?public\\.${table}\\b`));
  });
});

describe('supabase/TUDO.sql', () => {
  const tudo = () => readFileSync('supabase/TUDO.sql', 'utf8').replace(/\r\n/g, '\n');

  it('está em dia com as migrações (gere com: node scripts/full-sql.mjs)', () => {
    const before = tudo();
    execFileSync(process.execPath, ['scripts/full-sql.mjs'], { stdio: 'ignore' });
    expect(tudo()).toBe(before);
  });

  it('traz todas as migrações, e a 0001 só roda num banco vazio', () => {
    const sql = tudo();
    for (const f of migrations) expect(sql).toContain(`===== ${f} =====`);
    expect(sql).toMatch(/if to_regclass\('public\.profiles'\) is null then\s+execute \$afterstep_0001\$/);
  });

  it('termina com a lista de conferência de cada tabela, RLS e função', () => {
    const check = tudo().split('===== CONFERÊNCIA =====')[1] ?? '';
    for (const t of SYNC_TABLES) expect(check).toContain(`'tabela ${t}'`);
    for (const t of SYNC_TABLES) expect(check).toContain(`'RLS ligada em ${t}'`);
    for (const r of rpcs) expect(check).toContain(`'função ${r}'`);
  });
});

// Junta os SQL que o servidor ainda não tem num arquivo só, para colar de uma vez no Supabase.
// Uso: node scripts/pending-sql.mjs 5 9   (gera supabase/RODAR_PENDENTES.sql com 0005 a 0009)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const [from = 5, to = 99] = process.argv.slice(2).map(Number);
const dir = 'supabase/migrations';
const files = readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).filter((f) => {
  const n = Number(f.slice(0, 4));
  return n >= from && n <= to;
}).sort();
const head = `-- AFTERSTEP: atualizações pendentes do banco (${files.join(', ')}).
-- Cole tudo no Supabase → SQL Editor → Run. Pode rodar de novo sem estragar nada:
-- cada parte usa "if not exists", "or replace" ou "on conflict".
-- Gerado por scripts/pending-sql.mjs; não edite à mão, edite os arquivos em supabase/migrations.
`;
const body = files.map((f) => `\n-- ===================== ${f} =====================\n${readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n').trim()}\n`).join('');
writeFileSync('supabase/RODAR_PENDENTES.sql', head + body);
console.log(`supabase/RODAR_PENDENTES.sql: ${files.length} arquivos`);

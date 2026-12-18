// Gera supabase/TUDO.sql: o banco inteiro do AFTERSTEP num arquivo só, para colar no Supabase.
// Serve num banco vazio e num banco que já tem tudo (pode rodar quantas vezes quiser).
// No fim, uma lista de conferência mostra item por item o que está no lugar.
// Uso: node scripts/full-sql.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const dir = 'supabase/migrations';
const files = readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
const read = (f) => readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n').trim();
const all = files.map(read).join('\n');

// A 0001 cria tabelas e funções sem "if not exists": só roda se o banco ainda não tem profiles.
const TAG = '$afterstep_0001$';
const guard = (sql) => {
  if (sql.includes(TAG)) throw new Error(`0001 não pode conter ${TAG}`);
  return `do $afterstep_guard$\nbegin\n  if to_regclass('public.profiles') is null then\n    execute ${TAG}\n${sql}\n${TAG};\n  end if;\nend\n$afterstep_guard$;`;
};

const uniq = (re) => [...new Set([...all.matchAll(re)].map((m) => m[1]))].sort();
const tables = uniq(/create table (?:if not exists )?public\.([a-z_]+)/gi);
const functions = uniq(/create (?:or replace )?function (?:public\.)?([a-z_]+)/gi);
const appTables = ['routines', 'routine_exercises', 'workout_sessions', 'set_logs', 'water_logs', 'check_ins', 'body_measurements', 'meal_entries'];

const q = (s) => `'${s}'`;
const rows = [
  ...tables.map((t) => `(${q(`tabela ${t}`)}, to_regclass(${q(`public.${t}`)}) is not null)`),
  ...tables.map((t) => `(${q(`RLS ligada em ${t}`)}, coalesce((select relrowsecurity from pg_class where oid = to_regclass(${q(`public.${t}`)})), false))`),
  ...['profiles', 'exercises', 'foods'].map((t) => `(${q(`app lê ${t}`)}, to_regclass(${q(`public.${t}`)}) is not null and has_table_privilege('authenticated', ${q(`public.${t}`)}, 'select'))`),
  ...appTables.map((t) => `(${q(`app lê e grava ${t}`)}, to_regclass(${q(`public.${t}`)}) is not null and has_table_privilege('authenticated', ${q(`public.${t}`)}, 'select, insert, update'))`),
  ...functions.map((f) => `(${q(`função ${f}`)}, exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = ${q(f)}))`),
  ...['enforce_invite', 'handle_new_user'].map((t) => `(${q(`gatilho ${t} no cadastro`)}, exists (select 1 from pg_trigger where tgrelid = 'auth.users'::regclass and tgname = ${q(t)}))`),
  `('registros de refeição aceitam ml', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'meal_entries' and column_name = 'unit'))`,
  `('alimentos da tabela TACO carregados', to_regclass('public.foods') is not null and (select count(*) from public.foods) > 0)`,
];
const check = `-- ===================== CONFERÊNCIA =====================
-- O resultado desta consulta aparece embaixo do editor. Tudo deve dizer "ok".
-- Se algum item disser "FALTA", copie a linha e me mande.
select item, case when ok then 'ok' else 'FALTA' end as status
from (values
  ${rows.join(',\n  ')}
) as conferencia(item, ok)
order by ok, item;
`;

const head = `-- AFTERSTEP: o banco inteiro num arquivo só (${files[0]} até ${files.at(-1)}).
-- Supabase → SQL Editor → New query → cole tudo → Run.
-- Serve num banco vazio e no banco que você já tem: pode rodar de novo sem estragar nada.
-- A 0001 só roda se o banco ainda não tem a tabela profiles; as outras usam "if not exists",
-- "or replace" e "on conflict". No fim, a CONFERÊNCIA lista cada tabela, RLS e função.
-- Gerado por scripts/full-sql.mjs; não edite à mão, edite os arquivos em supabase/migrations.
--
-- Depois de rodar, para tornar sua conta administradora (troque pelo seu e-mail, já cadastrado no app):
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'SEU_EMAIL_AQUI');
`;
const body = files.map((f) => `\n-- ===================== ${f} =====================\n${f.startsWith('0001') ? guard(read(f)) : read(f)}\n`).join('');
writeFileSync('supabase/TUDO.sql', `${head}${body}\n${check}`);
console.log(`supabase/TUDO.sql: ${files.length} migrações, ${tables.length} tabelas, ${functions.length} funções na conferência`);

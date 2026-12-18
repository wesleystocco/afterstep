// Teste de carga do AFTERSTEP: sobe o número de pessoas simultâneas em degraus e mede,
// em cada degrau, quantas chamadas por segundo o serviço aguenta, quanto cada uma demora
// e se o ritmo fica estável. Para sozinho quando os erros passam de 5% ou a demora explode.
//
// Uso:
//   node scripts/stress-test.mjs site            -> o site (Vercel)
//   node scripts/stress-test.mjs api             -> o servidor de dados (Supabase), sem login
//   STRESS_TOKEN=<token de uma conta de teste> node scripts/stress-test.mjs api
//                                               -> o mesmo, logado: lê dados de verdade
// Opções: STEPS=10,25,50 (pessoas por degrau)  SECONDS=20 (duração de cada degrau)
//         SITE=https://afterstep-app.vercel.app
import { readFileSync } from 'node:fs';

const mode = process.argv[2] ?? 'api';
const env = Object.fromEntries(
  readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split(/\r?\n/).filter((l) => l.includes('=')).map((l) => l.split(/=(.*)/s).slice(0, 2)),
);
const SITE = process.env.SITE ?? 'https://afterstep-app.vercel.app';
const API = env.VITE_SUPABASE_URL;
const KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const TOKEN = process.env.STRESS_TOKEN;
const STEPS = (process.env.STEPS ?? (mode === 'site' ? '10,25,50,100,200' : '10,25,50,100,200,400')).split(',').map(Number);
const SECONDS = Number(process.env.SECONDS ?? 20);
const WINDOW_MS = 5000;

// O que o app pede ao abrir e a cada sincronização (src/sync/engine.ts): perfil, catálogos e as 8 tabelas.
const TABLES = ['routines', 'routine_exercises', 'workout_sessions', 'set_logs', 'water_logs', 'check_ins', 'body_measurements', 'meal_entries'];
const pull = (t) => `${API}/rest/v1/${t}?select=*&server_seq=gt.0&order=server_seq.asc&limit=500`;
const SYNC = [`${API}/rest/v1/profiles?select=*&limit=1`, pull('exercises'), pull('foods'), ...TABLES.map(pull)];
const apiHeaders = { apikey: KEY, ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) };

async function siteVisit() {
  const html = await fetch(`${SITE}/`).then((r) => r.text());
  const js = html.match(/assets\/index-[\w-]+\.js/)?.[0];
  return [`${SITE}/`, `${SITE}/manifest.webmanifest`, ...(js ? [`${SITE}/${js}`] : [])];
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

async function runStep(users, urls, headers) {
  const lat = [];
  const status = {};
  const windows = [];
  const start = Date.now();
  const end = start + SECONDS * 1000;
  async function one(url) {
    const t = performance.now();
    let code;
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) });
      await r.arrayBuffer();
      code = r.status;
    } catch (e) {
      code = e.name === 'TimeoutError' ? 'tempo esgotado' : 'falha de rede';
    }
    lat.push(performance.now() - t);
    status[code] = (status[code] ?? 0) + 1;
    const w = Math.floor((Date.now() - start) / WINDOW_MS);
    windows[w] = (windows[w] ?? 0) + 1;
  }
  async function user() {
    while (Date.now() < end) for (const u of urls) { if (Date.now() >= end) break; await one(u); }
  }
  await Promise.all(Array.from({ length: users }, user));
  const total = lat.length;
  const expected = TOKEN || mode === 'site' ? [200] : [200, 401];
  const ok = Object.entries(status).filter(([c]) => expected.includes(Number(c))).reduce((s, [, n]) => s + n, 0);
  lat.sort((a, b) => a - b);
  const rates = windows.slice(0, Math.floor((SECONDS * 1000) / WINDOW_MS)).map((n) => (n ?? 0) / (WINDOW_MS / 1000));
  const mean = rates.reduce((s, r) => s + r, 0) / (rates.length || 1);
  const sd = Math.sqrt(rates.reduce((s, r) => s + (r - mean) ** 2, 0) / (rates.length || 1));
  return {
    users, total, perSec: total / SECONDS, errors: total - ok, errorPct: total ? ((total - ok) / total) * 100 : 0,
    p50: percentile(lat, 50), p95: percentile(lat, 95), p99: percentile(lat, 99), status,
    steadiness: mean ? 100 - (sd / mean) * 100 : 0,
  };
}

const urls = mode === 'site' ? await siteVisit() : SYNC;
const headers = mode === 'site' ? {} : apiHeaders;
console.log(`Alvo: ${mode === 'site' ? SITE : API + (TOKEN ? ' (logado)' : ' (sem login)')}`);
console.log(`Cada pessoa repete sem pausa: ${urls.length} chamadas. Degraus: ${STEPS.join(', ')} pessoas, ${SECONDS} s cada.\n`);
console.log('pessoas | chamadas/s | metade em | 95% em  | 99% em  | erros  | ritmo estável');
const results = [];
for (const users of STEPS) {
  const r = await runStep(users, urls, headers);
  results.push(r);
  const ms = (v) => `${Math.round(v)} ms`.padStart(7);
  console.log(
    `${String(users).padStart(7)} | ${r.perSec.toFixed(0).padStart(10)} | ${ms(r.p50).padStart(9)} | ${ms(r.p95)} | ${ms(r.p99)} | ${r.errorPct.toFixed(1).padStart(5)}% | ${r.steadiness.toFixed(0)}%`,
  );
  if (r.errors) console.log(`        respostas: ${JSON.stringify(r.status)}`);
  if (r.errorPct > 5 || r.p95 > 5000) { console.log('\nParei aqui: erros acima de 5% ou demora acima de 5 s.'); break; }
}
console.log(`\nRESULTADO_JSON ${JSON.stringify({ mode, logged: Boolean(TOKEN), seconds: SECONDS, calls: urls.length, results })}`);

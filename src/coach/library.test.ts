import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { START_RATIO } from './startLoad';
import { variationOf } from './variations';

/** Todos os exercícios que as migrações colocam no banco: [slug, nome, músculo, equipamento]. */
function seeded(): Array<[string, string, string, string]> {
  const dir = join(__dirname, '../../supabase/migrations');
  const out: Array<[string, string, string, string]> = [];
  for (const f of ['0001_init.sql', '0014_about_you.sql']) {
    const sql = readFileSync(join(dir, f), 'utf8');
    const block = sql.slice(sql.indexOf('insert into public.exercises'));
    for (const m of block.matchAll(/\('([^']+)', '((?:[^']|'')+)', '([^']+)', '([^']+)'\)/g)) out.push([m[1], m[2], m[3], m[4]]);
  }
  return out;
}

const MUSCLES = new Set(['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Pernas', 'Posterior', 'Glúteos', 'Panturrilha', 'Core']);
const EQUIPMENT = new Set(['Barra', 'Halteres', 'Halter', 'Máquina', 'Cabo', 'Peso do corpo']);

it('has about 120 exercises, each with a known muscle and equipment and a unique slug', () => {
  const all = seeded();
  expect(all.length).toBeGreaterThanOrEqual(115);
  expect(new Set(all.map((e) => e[0])).size).toBe(all.length);
  for (const [slug, , muscle, equipment] of all) {
    expect(MUSCLES.has(muscle), slug).toBe(true);
    expect(EQUIPMENT.has(equipment), slug).toBe(true);
  }
});

it('has enough choice for lower-body focus and for training at home', () => {
  const all = seeded();
  expect(all.filter((e) => e[2] === 'Glúteos').length).toBeGreaterThanOrEqual(10);
  const home = all.filter((e) => ['Peso do corpo', 'Halteres', 'Halter'].includes(e[3]));
  for (const m of MUSCLES) expect(home.some((e) => e[2] === m), `${m} em casa`).toBe(true);
});

it('starting loads and easier/harder versions only point at exercises that exist', () => {
  const slugs = new Set(seeded().map((e) => e[0]));
  for (const s of Object.keys(START_RATIO)) expect(slugs.has(s), s).toBe(true);
  for (const s of slugs) {
    for (const d of ['easier', 'harder'] as const) {
      const v = variationOf(s, d);
      if (v) expect(slugs.has(v), `${s} → ${v}`).toBe(true);
    }
  }
});

it('push-ups get easier at home, with knees down, instead of a machine', () => {
  expect(variationOf('flexao', 'easier')).toBe('flexao-joelhos');
  expect(variationOf('flexao-joelhos', 'harder')).toBe('flexao');
  expect(variationOf('barra-fixa-assistida', 'harder')).toBe('barra-fixa');
});

import { readFileSync } from 'node:fs';
import type { Exercise } from '../db/types';
import { buildPlan, type PlanInput } from './plan';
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

describe('plans with the whole library', () => {
  const full: Exercise[] = seeded().map(([slug, name, muscle_group, equipment], i) => ({
    id: `x-${slug}`, slug, name, muscle_group, equipment, updated_at: '', deleted_at: null, server_seq: i + 1,
  }));
  const bySlug = new Map(full.map((e) => [e.slug, e]));
  const base: PlanInput = { goal: 'hipertrofia', days: 4, minutes: 60, place: 'academia', bodyType: 'normal', heightCm: null, weightKg: 65 };

  it('never repeats an exercise inside a session, at the gym or at home', () => {
    for (const place of ['academia', 'casa'] as const) for (const focus of ['inferiores', 'superiores', 'equilibrado'] as const) for (const days of [2, 3, 4, 5, 6]) {
      for (const r of buildPlan({ ...base, place, focus, days }, full).routines) {
        const slugs = r.exercises.map((e) => e.slug);
        expect(new Set(slugs).size, `${place} ${focus} ${days} ${r.name}`).toBe(slugs.length);
        if (place === 'casa') for (const s of slugs) expect(['Peso do corpo', 'Halteres', 'Halter']).toContain(bySlug.get(s)?.equipment);
      }
    }
  });

  it('a glute day for a woman uses several different glute exercises', () => {
    const r = buildPlan({ ...base, sex: 'feminino', focus: 'inferiores', days: 3 }, full);
    const glutes = r.routines.find((x) => /Glúteos/.test(x.name))!;
    const glute = glutes.exercises.filter((e) => bySlug.get(e.slug)?.muscle_group === 'Glúteos');
    expect(glute.length).toBeGreaterThanOrEqual(2);
  });

  it('60+ at the gym starts each session with a machine or cable', () => {
    const r = buildPlan({ ...base, age: 68 }, full);
    for (const s of r.routines) expect(['Máquina', 'Cabo']).toContain(bySlug.get(s.exercises[0].slug)?.equipment);
  });
});

describe('quality of focus plans with the whole library', () => {
  const full: Exercise[] = seeded().map(([slug, name, muscle_group, equipment], i) => ({
    id: `x-${slug}`, slug, name, muscle_group, equipment, updated_at: '', deleted_at: null, server_seq: i + 1,
  }));
  const base: PlanInput = { goal: 'hipertrofia', days: 3, minutes: 60, place: 'academia', bodyType: 'normal', heightCm: null, weightKg: 62 };

  it('the glute day does not repeat the first lower day', () => {
    const r = buildPlan({ ...base, sex: 'feminino', focus: 'inferiores' }, full);
    const a = new Set(r.routines[0].exercises.map((e) => e.slug));
    const g = r.routines[2].exercises.filter((e) => a.has(e.slug));
    expect(g.length).toBeLessThanOrEqual(1);
  });

  it('every session of a focus plan opens with a big exercise, not an isolation one', () => {
    for (const place of ['academia', 'casa'] as const) for (const focus of ['inferiores', 'superiores'] as const) for (const days of [2, 3, 4, 5, 6]) {
      for (const s of buildPlan({ ...base, place, focus, days }, full).routines) {
        expect(s.exercises[0].sets, `${place} ${focus} ${days} ${s.name}`).toBe(4);
      }
    }
  });

  it('small exercises from the new library rest like small exercises', () => {
    const r = buildPlan({ ...base, age: 66 }, full);
    const small = ['elevacao-lateral-cabo', 'flexora-em-pe', 'cadeira-flexora'];
    for (const e of r.routines.flatMap((x) => x.exercises).filter((x) => small.includes(x.slug))) expect(e.restSeconds, e.slug).toBe(60);
  });

  it('the reasons state the repetitions the plan really uses', () => {
    const r = buildPlan({ ...base, sex: 'feminino' }, full);
    const ex = r.routines[0].exercises[1];
    expect(r.reasons.join(' ')).toContain(`${ex.repsMin} a ${ex.repsMax} repetições`);
  });
});

it('focus plans leave out hold-for-time exercises, which do not fit a rep range', () => {
  const full: Exercise[] = seeded().map(([slug, name, muscle_group, equipment], i) => ({
    id: `x-${slug}`, slug, name, muscle_group, equipment, updated_at: '', deleted_at: null, server_seq: i + 1,
  }));
  for (const focus of ['inferiores', 'superiores'] as const) for (const days of [2, 3, 4, 5, 6]) for (const place of ['academia', 'casa'] as const) {
    const r = buildPlan({ goal: 'hipertrofia', days, minutes: 75, place, bodyType: 'normal', heightCm: null, weightKg: 62, focus }, full);
    for (const e of r.routines.flatMap((x) => x.exercises)) expect(['prancha', 'prancha-lateral', 'agachamento-parede']).not.toContain(e.slug);
  }
});

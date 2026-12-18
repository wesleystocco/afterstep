import { library } from './testLibrary';
import { variationOf, variationsOf, needsEasier } from './variations';

const slugs = new Set(library.map((e) => e.slug));
const s = (load: number, reps: number, rir: number | null) => ({ load, reps, rir });
const target = { sets: 3, repsMin: 8, repsMax: 10 };

describe('variationOf', () => {
  it('pairs exercises that exist in the library', () => {
    expect(variationOf('barra-fixa', 'easier')).toBe('barra-fixa-assistida');
    expect(variationsOf('barra-fixa', 'easier')).toContain('puxada-frontal');
    expect(variationOf('puxada-frontal', 'harder')).toBe('barra-fixa');
    expect(variationOf('agachamento-livre', 'easier')).toBe('leg-press');
    expect(variationOf('agachamento-bulgaro', 'easier')).toBe('afundo');
    expect(variationOf('flexao', 'easier')).toBe('flexao-joelhos');
    expect(variationOf('prancha', 'harder')).toBeNull();
    for (const dir of ['easier', 'harder'] as const) {
      for (const slug of slugs) {
        // Quem ainda só tem os 33 exercícios de 0001 também recebe uma oferta que existe.
        const options = variationsOf(slug, dir);
        if (options.length) expect(options.some((v) => slugs.has(v)), `${slug} ${dir}`).toBe(true);
      }
    }
  });
});

describe('needsEasier', () => {
  const bad = [s(55, 6, 0), s(55, 6, 0)];
  const ok = [s(55, 9, 1)];
  it('asks after three struggling sessions in a row when there is load', () => {
    expect(needsEasier([bad, bad, bad], target, 'Barra')).toBe(true);
    expect(needsEasier([bad, bad], target, 'Barra')).toBe(false);
    expect(needsEasier([bad, ok, bad], target, 'Barra')).toBe(false);
  });
  it('asks after two on bodyweight, where the load cannot go down', () => {
    const bw = [s(0, 5, 0)];
    expect(needsEasier([bw, bw], target, 'Peso do corpo')).toBe(true);
    expect(needsEasier([bw], target, 'Peso do corpo')).toBe(false);
  });
});

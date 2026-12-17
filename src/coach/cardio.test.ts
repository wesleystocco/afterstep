import { cardioPlan } from './cardio';

describe('cardioPlan', () => {
  it('sets the weekly minutes by goal, and an aerobic secondary goal lifts strength goals', () => {
    const minutes = (goal: Parameters<typeof cardioPlan>[0]['goal'], secondary: Parameters<typeof cardioPlan>[0]['goal'] | null = null) =>
      cardioPlan({ goal, days: 3, preferences: { secondary_goal: secondary } }).minutesPerWeek;
    expect([minutes('emagrecimento'), minutes('saude'), minutes('condicionamento'), minutes('hipertrofia'), minutes('forca')])
      .toEqual([150, 150, 180, 60, 60]);
    expect(minutes('hipertrofia', 'condicionamento')).toBe(120);
    expect(minutes('emagrecimento', 'hipertrofia')).toBe(150);
  });

  it('picks the first activity the person likes, walking when none', () => {
    expect(cardioPlan({ goal: 'saude', days: 3, preferences: { likes: ['natacao', 'bicicleta'] } }).activity).toBe('natacao');
    expect(cardioPlan({ goal: 'saude', days: 3, preferences: null }).activity).toBe('caminhada');
  });

  it('leaves out impact activities for whoever avoids impact, and says why', () => {
    const p = cardioPlan({ goal: 'emagrecimento', days: 3, preferences: { likes: ['corrida', 'bicicleta'], avoid_impact: true } });
    expect(p.activity).toBe('bicicleta');
    expect(p.reasons).toContain('Corrida fica de fora porque você prefere evitar impacto.');
    expect(cardioPlan({ goal: 'saude', days: 3, preferences: { likes: ['corrida'], avoid_impact: true } }).activity).toBe('caminhada');
  });

  it('spreads the sessions over rest days first, then after strength days', () => {
    // 3 dias de força (seg, qua, sex): 150 min viram 4 sessões de 40 min em ter, qui, sáb, dom.
    const three = cardioPlan({ goal: 'emagrecimento', days: 3, preferences: null });
    expect(three.sessions).toEqual([
      { day: 2, minutes: 40, afterStrength: false }, { day: 4, minutes: 40, afterStrength: false },
      { day: 6, minutes: 40, afterStrength: false }, { day: 0, minutes: 40, afterStrength: false },
    ]);
    // 6 dias de força: só domingo livre; o resto entra depois do treino.
    const six = cardioPlan({ goal: 'condicionamento', days: 6, preferences: null });
    expect(six.sessions.at(-1)).toEqual({ day: 0, minutes: 35, afterStrength: false });
    expect(six.sessions.slice(0, -1).every((s) => s.afterStrength)).toBe(true);
    expect(six.sessions).toHaveLength(5);
    expect(cardioPlan({ goal: 'hipertrofia', days: 4, preferences: null }).sessions).toEqual([
      { day: 3, minutes: 30, afterStrength: false }, { day: 6, minutes: 30, afterStrength: false },
    ]);
  });
});

it('lists the cardio days in week order, Monday first', () => {
  const p = cardioPlan({ goal: 'emagrecimento', days: 5, preferences: null });
  expect(p.sessions.map((s) => s.day)).toEqual([1, 3, 6, 0]);
});

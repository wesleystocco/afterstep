import { BMI_BANDS, FAT_BANDS, gaugeAngle, glasses, goalDate, loadsFor, macroSplit, scalePct } from './visuals';

describe('desenhos das fórmulas', () => {
  it('põe o ponteiro do velocímetro de -90 a 90 graus, preso nas pontas', () => {
    expect(gaugeAngle(15, 15, 40)).toBe(-90);
    expect(gaugeAngle(40, 15, 40)).toBe(90);
    expect(gaugeAngle(27.5, 15, 40)).toBe(0);
    expect(gaugeAngle(10, 15, 40)).toBe(-90);
    expect(gaugeAngle(55, 15, 40)).toBe(90);
  });

  it('divide o IMC nas faixas da OMS, de 15 a 40', () => {
    expect(BMI_BANDS.map((b) => [b.from, b.to])).toEqual([[15, 18.5], [18.5, 25], [25, 30], [30, 40]]);
    expect(BMI_BANDS.map((b) => b.tone)).toEqual(['baixo', 'ok', 'acima', 'alto']);
  });

  it('tem faixas de referência de gordura por sexo, em ordem e sem buracos', () => {
    for (const bands of Object.values(FAT_BANDS)) {
      for (let i = 1; i < bands.length; i++) expect(bands[i].from).toBe(bands[i - 1].to);
    }
    expect(FAT_BANDS.feminino[0].from).toBe(10);
    expect(FAT_BANDS.masculino[0].from).toBe(2);
  });

  it('acha a posição de um valor numa régua, em porcentagem', () => {
    expect(scalePct(25, 10, 40)).toBe(50);
    expect(scalePct(5, 10, 40)).toBe(0);
    expect(scalePct(50, 10, 40)).toBe(100);
  });

  it('divide as calorias em proteína, carboidrato e gordura', () => {
    const s = macroSplit(2000, 70);
    expect(s.map((m) => m.key)).toEqual(['protein', 'carbs', 'fat']);
    expect(s[0]).toMatchObject({ grams: 126, pct: 25 });
    expect(s[2]).toMatchObject({ grams: 56, pct: 25 });
    expect(s.reduce((a, m) => a + m.pct, 0)).toBe(100);
  });

  it('conta copos de 250 ml, para cima', () => {
    expect(glasses(2450)).toBe(10);
    expect(glasses(2500)).toBe(10);
    expect(glasses(0)).toBe(0);
  });

  it('mostra as cargas de 100 a 60% com as repetições típicas', () => {
    expect(loadsFor(100)).toEqual([
      { pct: 100, reps: '1', kg: 100 }, { pct: 90, reps: '4', kg: 90 }, { pct: 80, reps: '8', kg: 80 },
      { pct: 70, reps: '12', kg: 70 }, { pct: 60, reps: '15', kg: 60 },
    ]);
    expect(loadsFor(83)[2].kg).toBe(66.5);
  });

  it('dá a data provável de chegar ao peso', () => {
    expect(goalDate(new Date(2026, 11, 18), 2).toDateString()).toBe(new Date(2027, 0, 1).toDateString());
  });
});

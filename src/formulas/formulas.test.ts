import {
  ACTIVITY, bmi, bmiBand, bodyFatNavy, calorieTargets, heartRate, maxHeartRate, oneRepMax, proteinRange, restingKcal,
  totalKcal, waterMl, weeksToGoal,
} from './formulas';

describe('IMC', () => {
  it('kg divided by height squared, one decimal', () => {
    expect(bmi(70, 175)).toBe(22.9);
  });
  it('adult bands by the WHO cut-offs', () => {
    expect(bmiBand(18.4, 30)?.label).toBe('Abaixo do peso');
    expect(bmiBand(22.9, 30)?.label).toBe('Peso adequado');
    expect(bmiBand(27, 30)?.label).toBe('Sobrepeso');
    expect(bmiBand(31, 30)?.label).toBe('Obesidade');
  });
  it('no adult band under 18: those use tables by age', () => {
    expect(bmiBand(22, 16)).toBeNull();
  });
});

describe('gasto', () => {
  it('Mifflin-St Jeor for men and women', () => {
    expect(restingKcal({ sex: 'masculino', kg: 80, cm: 180, age: 30 })).toBe(1780);
    expect(restingKcal({ sex: 'feminino', kg: 60, cm: 165, age: 30 })).toBe(1320);
  });
  it('daily total multiplies by the activity level', () => {
    expect(totalKcal(1780, 'moderado')).toBe(Math.round(1780 * ACTIVITY.moderado.factor));
  });
  it('deficit never goes below the resting burn nor the safe floor', () => {
    const t = calorieTargets({ total: 1600, resting: 1320, sex: 'feminino' });
    expect(t.lose).toBeGreaterThanOrEqual(1320);
    expect(t.lose).toBeGreaterThanOrEqual(1200);
    expect(t.keep).toBe(1600);
    expect(t.gain).toBe(1900);
  });
  it('a 500 kcal deficit when there is room for it', () => {
    expect(calorieTargets({ total: 2800, resting: 1780, sex: 'masculino' }).lose).toBe(2300);
  });
});

describe('outros', () => {
  it('protein 1.6 to 2.2 g per kg for people who train', () => {
    expect(proteinRange(70)).toEqual({ min: 112, max: 154 });
  });
  it('water 35 ml per kg, rounded to 50 ml', () => {
    expect(waterMl(70)).toBe(2450);
  });
  it('US Navy body fat for men and women', () => {
    expect(bodyFatNavy({ sex: 'masculino', cm: 180, waist: 85, neck: 38 })).toBe(16.1);
    expect(bodyFatNavy({ sex: 'feminino', cm: 165, waist: 72, neck: 32, hip: 98 })).toBeCloseTo(27.4, 0);
    expect(bodyFatNavy({ sex: 'feminino', cm: 165, waist: 72, neck: 32 })).toBeNull();
    expect(bodyFatNavy({ sex: 'masculino', cm: 180, waist: 35, neck: 38 })).toBeNull();
  });
  it('max heart rate by Tanaka and the moderate and vigorous zones', () => {
    expect(maxHeartRate(30)).toBe(187);
    expect(heartRate(30)).toEqual({ max: 187, moderate: [120, 142], vigorous: [144, 178] });
  });
  it('one-rep max by Epley, only up to 12 reps', () => {
    expect(oneRepMax(100, 10)).toBe(133);
    expect(oneRepMax(100, 1)).toBe(100);
    expect(oneRepMax(100, 15)).toBeNull();
  });
  it('weeks to reach a weight at a daily deficit (7700 kcal per kg)', () => {
    expect(weeksToGoal({ kg: 80, targetKg: 75, kcalPerDay: 500 })).toBe(11);
    expect(weeksToGoal({ kg: 80, targetKg: 80, kcalPerDay: 500 })).toBe(0);
    expect(weeksToGoal({ kg: 80, targetKg: 75, kcalPerDay: 0 })).toBeNull();
  });
});

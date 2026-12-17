import { dominantGear, gearOf } from './gear';

describe('equipamento do treino', () => {
  it('reads the equipment names of the exercise catalog', () => {
    expect(gearOf('Barra')).toBe('barbell');
    expect(gearOf('Halteres')).toBe('dumbbell');
    expect(gearOf('Halter')).toBe('dumbbell');
    expect(gearOf('Cabo')).toBe('cable');
    expect(gearOf('Máquina')).toBe('machine');
    expect(gearOf('maquina')).toBe('machine');
    expect(gearOf('Peso do corpo')).toBe('bodyweight');
    expect(gearOf('Kettlebell')).toBe('kettlebell');
    expect(gearOf(null)).toBe('plate');
    expect(gearOf('Elástico')).toBe('plate');
  });

  it('picks what the workout used most, counting each series', () => {
    expect(dominantGear(['Halteres', 'Barra', 'Halteres', 'Máquina'])).toBe('dumbbell');
    expect(dominantGear(['Barra', 'Barra', 'Cabo'])).toBe('barbell');
  });

  it('breaks a tie by the first one used, and falls back to a plate', () => {
    expect(dominantGear(['Cabo', 'Barra', 'Barra', 'Cabo'])).toBe('cable');
    expect(dominantGear([])).toBe('plate');
    expect(dominantGear([null, null])).toBe('plate');
  });
});

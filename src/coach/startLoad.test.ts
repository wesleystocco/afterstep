import { startingLoad } from './startLoad';

describe('startingLoad', () => {
  it('scales the first load with body weight, rounded down to the equipment step', () => {
    expect(startingLoad('supino-reto', 'Barra', 67)).toBe(25);
    expect(startingLoad('supino-reto', 'Barra', 90)).toBe(35);
    expect(startingLoad('leg-press', 'Máquina', 67)).toBe(65);
    expect(startingLoad('rosca-martelo', 'Halteres', 67)).toBe(5);
  });
  it('starts lighter for a body with more fat and heavier for an athletic one', () => {
    expect(startingLoad('supino-reto', 'Barra', 67, 'gordura')).toBe(22.5);
    expect(startingLoad('supino-reto', 'Barra', 67, 'atletico')).toBe(30);
  });
  it('never goes below one step for loaded exercises', () => {
    expect(startingLoad('elevacao-lateral', 'Halteres', 35)).toBe(1);
  });
  it('has no load for body-weight exercises, unknown exercises or missing weight', () => {
    expect(startingLoad('flexao', 'Peso do corpo', 67)).toBeNull();
    expect(startingLoad('exercicio-novo', 'Barra', 67)).toBeNull();
    expect(startingLoad('supino-reto', 'Barra', null)).toBeNull();
  });
});

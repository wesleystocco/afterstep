import { validateRoutine } from './FichaEdit';

describe('validateRoutine', () => {
  it('requires a name and at least one exercise', () => {
    expect(validateRoutine('  ', [1])).toBe('Dê um nome à ficha');
    expect(validateRoutine('Upper B', [])).toBe('Adicione ao menos um exercício');
    expect(validateRoutine('Upper B', [1])).toBeNull();
  });
});

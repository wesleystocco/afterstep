import { describe, expect, it } from 'vitest';
import { PHOTO_CREDITS, photoKey, photoUrl } from './photos';

describe('foto do treino de hoje', () => {
  it('reconhece o tipo pelo nome da ficha', () => {
    expect(photoKey({ name: 'Puxar A' })).toBe('puxar');
    expect(photoKey({ name: 'Costas e bíceps' })).toBe('puxar');
    expect(photoKey({ name: 'Empurrar B' })).toBe('empurrar');
    expect(photoKey({ name: 'Peito' })).toBe('empurrar');
    expect(photoKey({ name: 'Inferior A' })).toBe('pernas');
    expect(photoKey({ name: 'Pernas' })).toBe('pernas');
    expect(photoKey({ name: 'Superior B' })).toBe('superior');
    expect(photoKey({ name: 'Corpo todo C' })).toBe('corpo-todo');
  });

  it('em casa usa sempre a foto de casa', () => {
    expect(photoKey({ name: 'Puxar A', place: 'casa' })).toBe('casa');
  });

  it('ficha com nome livre usa o músculo mais treinado', () => {
    expect(photoKey({ name: 'Treino da Ana', muscles: ['Costas', 'Bíceps'] })).toBe('puxar');
    expect(photoKey({ name: 'Segunda', muscles: ['Peito', 'Tríceps'] })).toBe('empurrar');
    expect(photoKey({ name: 'Dia 3', muscles: ['Glúteos', 'Pernas'] })).toBe('pernas');
    expect(photoKey({ name: 'Livre', muscles: [] })).toBe('corpo-todo');
  });

  it('toda foto tem endereço e crédito do fotógrafo', () => {
    const keys = ['puxar', 'empurrar', 'pernas', 'superior', 'corpo-todo', 'casa', 'entrada'] as const;
    for (const k of keys) {
      expect(photoUrl(k)).toBeTruthy();
      expect(PHOTO_CREDITS.find((c) => c.key === k)?.author).toBeTruthy();
    }
  });
});

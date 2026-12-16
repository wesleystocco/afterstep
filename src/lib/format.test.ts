import { formatDuration, formatKg, formatVolume, parseLoad } from './format';

describe('parseLoad', () => {
  it('accepts comma and dot decimals', () => {
    expect(parseLoad('62,5')).toBe(62.5);
    expect(parseLoad('62.5')).toBe(62.5);
  });
  it('accepts zero (body weight)', () => {
    expect(parseLoad('0')).toBe(0);
  });
  it('rejects empty, negative and non numeric input', () => {
    expect(parseLoad('')).toBeNull();
    expect(parseLoad('   ')).toBeNull();
    expect(parseLoad('-5')).toBeNull();
    expect(parseLoad('abc')).toBeNull();
  });
});

describe('formatting', () => {
  it('formats kg with pt-BR decimals', () => {
    expect(formatKg(62.5)).toBe('62,5 kg');
    expect(formatKg(65)).toBe('65 kg');
  });
  it('formats volume with thousands dot', () => {
    expect(formatVolume(8420)).toBe('8.420 kg');
  });
  it('formats duration as mm:ss', () => {
    expect(formatDuration(1934)).toBe('32:14');
    expect(formatDuration(65)).toBe('01:05');
  });
});

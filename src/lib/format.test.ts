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

import { stepText } from './format';

describe('stepText', () => {
  it('steps a text value up and down with pt-BR output', () => {
    expect(stepText('62,5', 2.5)).toBe('65');
    expect(stepText('65', -2.5)).toBe('62,5');
    expect(stepText('', 2.5)).toBe('2,5');
    expect(stepText('0', -2.5)).toBe('0');
    expect(stepText('10', 1, 1)).toBe('11');
    expect(stepText('1', -1, 1)).toBe('1');
    expect(stepText('abc', 1)).toBe('1');
  });
});

import { formatLiters } from './format';

describe('formatLiters', () => {
  it('formats ml as liters with a decimal comma and up to two places', () => {
    expect(formatLiters(1250)).toBe('1,25 L');
    expect(formatLiters(2500)).toBe('2,5 L');
    expect(formatLiters(0)).toBe('0 L');
    expect(formatLiters(150)).toBe('0,15 L');
    expect(formatLiters(3000)).toBe('3 L');
  });
});

import { plural } from './format';

describe('plural', () => {
  it('uses the singular only for exactly one', () => {
    expect(plural(1, 'série', 'séries')).toBe('1 série');
    expect(plural(0, 'série', 'séries')).toBe('0 séries');
    expect(plural(3, 'série', 'séries')).toBe('3 séries');
  });
});

import { formatInt, formatNumber } from './format';

describe('formatNumber / formatInt', () => {
  it('writes Brazilian numbers with a fixed number of decimals', () => {
    expect(formatNumber(2759)).toBe('2.759');
    expect(formatNumber(24.66, 1)).toBe('24,7');
    expect(formatNumber(80, 1)).toBe('80,0');
  });
  it('rounds to a whole number with thousands separator', () => {
    expect(formatInt(12345.6)).toBe('12.346');
    expect(formatInt(0)).toBe('0');
  });
});

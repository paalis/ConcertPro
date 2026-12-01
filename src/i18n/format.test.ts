import { describe, expect, it } from 'vitest';
import { fmt, parseNum } from './format';

describe('format', () => {
  it('formats with decimal comma and minus sign', () => {
    expect(fmt(1.234, 2)).toBe('1,23');
    expect(fmt(-3.5, 1)).toBe('−3,5');
    expect(fmt(-0.01, 1)).toBe('0,0');
    expect(fmt(2, 1, { sign: true })).toBe('+2,0');
    expect(fmt(-2, 0, { ascii: true })).toBe('-2');
  });
  it('parses comma, dot and minus sign', () => {
    expect(parseNum('1,5')).toBe(1.5);
    expect(parseNum(' -2.25 ')).toBe(-2.25);
    expect(parseNum('−4')).toBe(-4);
    expect(parseNum('abc')).toBeNull();
    expect(parseNum('')).toBeNull();
  });
});

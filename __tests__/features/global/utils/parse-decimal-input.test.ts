/**
 * parseDecimalInput Tests
 *
 * Reads the number a person typed in a field: comma or dot as the decimal mark, no letters.
 */

import { describe, it, expect } from 'bun:test';

import { parseDecimalInput } from '@/features/global/utils/parse-decimal-input';

describe('parseDecimalInput', () => {
  it('reads whole numbers', () => {
    expect(parseDecimalInput('1250')).toBe(1250);
  });

  it('accepts a dot or a comma as the decimal mark', () => {
    expect(parseDecimalInput('1250.5')).toBe(1250.5);
    expect(parseDecimalInput('1250,5')).toBe(1250.5);
  });

  it('ignores spaces around and inside the number', () => {
    expect(parseDecimalInput('  99,90 ')).toBe(99.9);
    expect(parseDecimalInput('1 250')).toBe(1250);
  });

  it('rejects what is not a number', () => {
    expect(parseDecimalInput('')).toBeNull();
    expect(parseDecimalInput('abc')).toBeNull();
    expect(parseDecimalInput('12abc')).toBeNull();
    expect(parseDecimalInput('1,2,3')).toBeNull();
    expect(parseDecimalInput('-5')).toBeNull();
  });
});

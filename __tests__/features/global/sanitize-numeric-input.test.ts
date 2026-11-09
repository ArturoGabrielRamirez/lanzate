/**
 * sanitizeNumericInput Tests
 *
 * What a number field lets through while typing. A stray letter used to reach the form as `NaN`,
 * which then could not be erased from the field.
 */

import { describe, it, expect } from 'bun:test';

import { sanitizeNumericInput } from '@/features/global/utils/sanitize-numeric-input';

describe('sanitizeNumericInput — integer', () => {
  it('keeps the digits and drops everything else', () => {
    expect(sanitizeNumericInput('50', 'integer')).toBe('50');
    expect(sanitizeNumericInput('5a0', 'integer')).toBe('50');
    expect(sanitizeNumericInput('-3', 'integer')).toBe('3');
    expect(sanitizeNumericInput('1.5', 'integer')).toBe('15');
    expect(sanitizeNumericInput('abc', 'integer')).toBe('');
  });
});

describe('sanitizeNumericInput — decimal', () => {
  it('keeps digits and a single decimal mark', () => {
    expect(sanitizeNumericInput('5000n', 'decimal')).toBe('5000');
    expect(sanitizeNumericInput('8.5', 'decimal')).toBe('8.5');
    expect(sanitizeNumericInput('8.5.3', 'decimal')).toBe('8.53');
    expect(sanitizeNumericInput('1e5', 'decimal')).toBe('15');
  });

  it('turns a comma into a dot, so the text is always readable by Number()', () => {
    expect(sanitizeNumericInput('8,5', 'decimal')).toBe('8.5');
    expect(Number(sanitizeNumericInput('1250,75', 'decimal'))).toBe(1250.75);
  });

  it('lets a trailing mark stay while the number is being typed, and an empty field stay empty', () => {
    expect(sanitizeNumericInput('8.', 'decimal')).toBe('8.');
    expect(sanitizeNumericInput('', 'decimal')).toBe('');
    expect(sanitizeNumericInput('$', 'decimal')).toBe('');
  });

  it('never leaves text that Number() turns into NaN', () => {
    for (const typed of ['5000n', '8,5', '1.2.3', '--4', 'x', '9 9', '.5']) {
      expect(Number.isNaN(Number(sanitizeNumericInput(typed, 'decimal') || '0'))).toBe(false);
    }
  });
});

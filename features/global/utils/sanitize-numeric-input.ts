import type { NumericInputFilter } from '@/features/global/types/form';

/**
 * Leaves only what a number field can hold, as the person types.
 *
 * - `integer`: digits only ("50a" is "50").
 * - `decimal`: digits and one decimal mark ("1,5x" is "1.5"). A comma becomes a dot, so the text is
 *   always one `Number()` can read: typing "8,5" no longer ends in `NaN`, which is what used to
 *   leave a field that could not be erased.
 */
export function sanitizeNumericInput(text: string, filter: NumericInputFilter): string {
  if (filter === 'integer') return text.replace(/\D/g, '');

  const cleaned = text.replace(/,/g, '.').replace(/[^\d.]/g, '');
  const firstMark = cleaned.indexOf('.');
  if (firstMark === -1) return cleaned;
  return cleaned.slice(0, firstMark + 1) + cleaned.slice(firstMark + 1).replace(/\./g, '');
}

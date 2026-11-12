import type { ParsedImportNumber } from '@/features/product-import/types/product-import.types';

/**
 * Reads a number the way people type it in a spreadsheet: "1.234,56", "1,234.56", "$ 1.500", "10,5".
 * - Empty text is a valid "no value" (`value: null`).
 * - When both separators appear, the last one is the decimal separator.
 * - A single separator repeated is a thousands separator ("1.234.567").
 * - A single comma is a decimal ("10,5"); a single dot is a decimal too, except "1.500"
 *   (1 to 3 digits, a dot, exactly 3 digits) which reads as thousands, as prices in pesos are written.
 */
export function parseLocalizedNumber(raw: string): ParsedImportNumber {
  const cleaned = raw.replace(/[\s $€£]|ARS|USD|EUR/gi, '');
  if (cleaned === '') return { ok: true, value: null };
  if (!/^-?[\d.,]+$/.test(cleaned)) return { ok: false };

  const negative = cleaned.startsWith('-');
  const body = negative ? cleaned.slice(1) : cleaned;
  if (body === '' || !/\d/.test(body)) return { ok: false };

  const lastDot = body.lastIndexOf('.');
  const lastComma = body.lastIndexOf(',');
  let normalized: string;

  if (lastDot !== -1 && lastComma !== -1) {
    const decimalSeparator = lastDot > lastComma ? '.' : ',';
    const thousandsSeparator = decimalSeparator === '.' ? ',' : '.';
    if (body.split(decimalSeparator).length > 2) return { ok: false };
    normalized = body.split(thousandsSeparator).join('').replace(decimalSeparator, '.');
  } else if (lastDot !== -1 || lastComma !== -1) {
    const separator = lastDot !== -1 ? '.' : ',';
    const parts = body.split(separator);
    const repeated = parts.length > 2;
    const thousandsDot = separator === '.' && /^[1-9]\d{0,2}$/.test(parts[0]) && parts[1].length === 3;
    normalized = repeated || thousandsDot ? parts.join('') : `${parts[0]}.${parts[1]}`;
  } else {
    normalized = body;
  }

  const value = Number(normalized);
  if (!Number.isFinite(value)) return { ok: false };
  return { ok: true, value: negative ? -value : value };
}

/**
 * Reads a number typed by a person: accepts a comma or a dot as the decimal mark ("1250,5" and
 * "1250.5" are the same) and ignores spaces. Returns null when it is not a number, so the caller
 * can say so instead of saving a wrong value.
 *
 * It does not understand thousands separators ("1.250" is 1.25): the field asks for the plain
 * number.
 */
export function parseDecimalInput(text: string): number | null {
  const cleaned = text.replace(/\s/g, '').replace(',', '.');
  if (cleaned === '' || !/^\d*\.?\d+$|^\d+\.$/.test(cleaned)) return null;

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Characters of Windows-1252 that sit in 0x80-0x9F, where it differs from Latin-1. */
const WINDOWS_1252_SPECIALS: Record<string, number> = {
  '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89,
  'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95,
  '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f,
};

const REPLACEMENT_BYTE = 0x3f; // "?"

/**
 * Encodes text as Windows-1252 bytes, the encoding Excel in Spanish assumes for a CSV that has no byte order mark.
 * A character that does not exist in Windows-1252 (an emoji, another alphabet) becomes "?".
 */
export function encodeWindows1252(text: string): Uint8Array {
  const bytes: number[] = [];
  for (const char of text) {
    const code = char.codePointAt(0) ?? REPLACEMENT_BYTE;
    if (code < 0x80 || (code >= 0xa0 && code <= 0xff)) bytes.push(code);
    else bytes.push(WINDOWS_1252_SPECIALS[char] ?? REPLACEMENT_BYTE);
  }
  return Uint8Array.from(bytes);
}

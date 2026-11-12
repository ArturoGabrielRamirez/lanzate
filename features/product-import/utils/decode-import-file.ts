/**
 * Reads the bytes of a CSV as text. UTF-8 first; Excel in Spanish saves "CSV (delimitado por comas)" as
 * Windows-1252, which is not valid UTF-8 as soon as there is an accent, so it is the fallback.
 */
export function decodeImportFile(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

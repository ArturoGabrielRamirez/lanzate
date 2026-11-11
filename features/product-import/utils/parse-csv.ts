import { IMPORT_DELIMITERS } from '@/features/product-import/constants/product-import.constants';
import type { ImportDelimiter } from '@/features/product-import/types/product-import.types';

/** Picks the delimiter that appears most in the first non-empty line, outside quotes. Comma wins ties. */
export function detectCsvDelimiter(text: string): ImportDelimiter {
  const counts = new Map<ImportDelimiter, number>(IMPORT_DELIMITERS.map((d) => [d, 0]));
  let inQuotes = false;
  let total = 0;

  for (const char of text) {
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (char === '\n' || char === '\r') {
        if (total > 0) break;
      } else if (counts.has(char as ImportDelimiter)) {
        counts.set(char as ImportDelimiter, (counts.get(char as ImportDelimiter) ?? 0) + 1);
        total += 1;
      }
    }
  }

  let best: ImportDelimiter = ',';
  let bestCount = 0;
  for (const delimiter of IMPORT_DELIMITERS) {
    const count = counts.get(delimiter) ?? 0;
    if (count > bestCount) {
      best = delimiter;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Parses CSV text (RFC 4180 quoting, `,` `;` or tab, LF/CRLF, optional BOM).
 * Rows whose cells are all blank are dropped. Cells are returned as written (not trimmed).
 */
export function parseCsv(input: string): { delimiter: ImportDelimiter; rows: string[][] } {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const delimiter = detectCsvDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const pushRow = () => {
    row.push(field);
    field = '';
    if (row.some((cell) => cell.trim() !== '')) rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"' && field === '') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      pushRow();
    } else {
      field += char;
    }
  }

  if (field !== '' || row.length > 0) pushRow();

  return { delimiter, rows };
}

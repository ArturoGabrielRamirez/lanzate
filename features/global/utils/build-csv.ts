const BOM = '﻿'
const LINE_END = '\r\n'
const FORMULA_START = /^[=+\-@]/

function escapeCell(cell: string): string {
  const safe = FORMULA_START.test(cell) ? `'${cell}` : cell
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/**
 * Builds CSV text for spreadsheets: UTF-8 BOM, comma separator, `\r\n` line ends. Cells with a comma, quote or
 * line break are quoted, and a cell that starts with `=`, `+`, `-` or `@` gets a leading `'` so it is never
 * run as a formula.
 */
export function buildCsv(header: string[], rows: string[][]): string {
  return BOM + [header, ...rows].map((row) => row.map(escapeCell).join(',')).join(LINE_END) + LINE_END
}

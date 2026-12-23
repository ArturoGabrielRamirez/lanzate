const BOM = '﻿'
const LINE_END = '\r\n'
const FORMULA_START = /^[=+\-@\t\r]/
const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/

function escapeCell(cell: string): string {
  const safe = FORMULA_START.test(cell) && !PLAIN_NUMBER.test(cell) ? `'${cell}` : cell
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/**
 * Builds CSV text for spreadsheets: UTF-8 BOM, comma separator, `\r\n` line ends. Cells with a comma, quote or
 * line break are quoted. A cell that starts with `=`, `+`, `-`, `@`, tab or CR gets a leading `'` so it is never
 * run as a formula, except plain numbers such as `-5.00`, which stay numbers.
 */
export function buildCsv(header: string[], rows: string[][]): string {
  return BOM + [header, ...rows].map((row) => row.map(escapeCell).join(',')).join(LINE_END) + LINE_END
}

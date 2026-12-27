/** Automatic code of a lot from its expiry date (YYYY-MM-DD), e.g. LOT-2026-12-31; empty while there is no date. */
export function autoBatchCodeFromDate(dateStr: string): string {
  return dateStr ? `LOT-${dateStr}` : '';
}

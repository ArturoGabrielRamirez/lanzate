/** Date of the strip of a detail summary card: `dd.MM.yy` (26.11.26). */
export function formatSummaryDate(date: Date | string): string {
  const value = typeof date === "string" ? new Date(date) : date;
  const day = String(value.getDate()).padStart(2, "0");
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const year = String(value.getFullYear()).slice(-2);
  return `${day}.${month}.${year}`;
}

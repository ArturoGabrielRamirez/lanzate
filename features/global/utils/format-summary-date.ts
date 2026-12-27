import { DEFAULT_TIME_ZONE } from "@/features/global/constants/time-zone.constants";

const FORMATTER = new Intl.DateTimeFormat("es-AR", {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
  timeZone: DEFAULT_TIME_ZONE,
});

/**
 * Date of the strip of a detail summary card: `dd.MM.yy` (26.11.26), in Argentina's time zone. The
 * zone is pinned because the server runs in UTC: with the machine's own zone a sale at 23:00 would
 * show the next day, and the server and the browser could disagree.
 */
export function formatSummaryDate(date: Date | string): string {
  const parts = FORMATTER.formatToParts(new Date(date));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("day")}.${part("month")}.${part("year")}`;
}

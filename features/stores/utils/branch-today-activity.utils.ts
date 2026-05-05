import { DAY_KEYS_BY_INDEX } from "@/features/stores/constants/create-branch-form";
import type { OpeningHours } from "@/features/stores/types/branch";
import type {
  BranchActivityHour,
  BranchTodayOrder,
} from "@/features/stores/types/branch-detail.types";

function parseHour(value: string): number | null {
  const [hour] = value.split(":");
  const parsed = Number(hour);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 23) return null;
  return parsed;
}

export function getBranchActivityHourRange(
  openingHours: unknown,
  now = new Date(),
) {
  const fallback = { startHour: 0, endHour: 23 };
  if (
    !openingHours ||
    typeof openingHours !== "object" ||
    Array.isArray(openingHours)
  ) {
    return fallback;
  }

  const hours = openingHours as OpeningHours;
  if (hours.isOpen24Hours) return fallback;
  if (!Array.isArray(hours.schedules) || hours.schedules.length === 0)
    return fallback;

  const todayKey = DAY_KEYS_BY_INDEX[now.getDay()];
  const todaySchedules = hours.schedules.filter((schedule) =>
    schedule.days.includes(todayKey),
  );
  if (todaySchedules.length === 0) return fallback;

  const starts = todaySchedules
    .map((schedule) => parseHour(schedule.openTime))
    .filter((hour): hour is number => hour !== null);
  const ends = todaySchedules
    .map((schedule) => parseHour(schedule.closeTime))
    .filter((hour): hour is number => hour !== null);

  if (starts.length === 0 || ends.length === 0) return fallback;

  const currentHour = now.getHours();
  const AFTER_BUFFER = 2;

  return {
    startHour: Math.min(...starts),
    endHour: Math.max(
      Math.max(...ends),
      Math.min(23, currentHour + AFTER_BUFFER),
    ),
  };
}

export function buildBranchActivityHours(
  orders: BranchTodayOrder[],
  openingHours: unknown,
  now = new Date(),
): BranchActivityHour[] {
  const { startHour, endHour } = getBranchActivityHourRange(openingHours, now);
  const safeEndHour = endHour < startHour ? 23 : endHour;
  const buckets = new Map<number, BranchTodayOrder[]>();

  for (const order of orders) {
    const hour = new Date(order.createdAt).getHours();
    const list = buckets.get(hour) ?? [];
    list.push(order);
    buckets.set(hour, list);
  }

  return Array.from({ length: safeEndHour - startHour + 1 }, (_, index) => {
    const hour = startHour + index;
    return {
      hour,
      label: String(hour).padStart(2, "0"),
      orders: buckets.get(hour) ?? [],
    };
  });
}

/**
 * Opening Hours Utilities
 *
 * Pure utility functions for opening hours validation and logic.
 */

import { WEEK_DAY_KEYS } from "@/features/stores/constants";
import type { WeekDayKey } from "@/features/stores/constants/create-branch-form";
import type { OverlapError, TimeSlotGroup } from "@/features/stores/types/branch";
import type { OpeningHours } from "@/features/stores/types/branch";
/**
 * Convert a "HH:mm" time string to total minutes since midnight.
 *
 * @param time - Time string in "HH:mm" format
 */
function toMinutes(time: string): number {
    const [hh, mm] = time.split(":");
    return parseInt(hh, 10) * 60 + parseInt(mm, 10);
}

/**
 * Detect overlapping time ranges between schedule groups.
 *
 * Two groups overlap when they share at least one day AND their time
 * intervals intersect: openA < closeB && openB < closeA.
 *
 * @param schedules - Array of TimeSlotGroup entries from the opening hours state
 * @returns Array of OverlapError entries, one per conflicting day per pair
 */
export function detectOverlaps(schedules: TimeSlotGroup[]): OverlapError[] {
    const errors: OverlapError[] = [];

    for (let i = 0; i < schedules.length; i++) {
        for (let j = i + 1; j < schedules.length; j++) {
            const a = schedules[i];
            const b = schedules[j];

            const openA = toMinutes(a.openTime);
            const closeA = toMinutes(a.closeTime);
            const openB = toMinutes(b.openTime);
            const closeB = toMinutes(b.closeTime);

            const timesOverlap = openA < closeB && openB < closeA;
            if (!timesOverlap) continue;

            for (const day of a.days) {
                if (b.days.includes(day)) {
                    errors.push({ indexA: i, indexB: j, day });
                }
            }
        }
    }

    return errors;
}



export function parseOpeningHours(value: unknown): OpeningHours | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as OpeningHours;
}

/**
 * Group schedules that share the exact same set of days into one row.
 * This is used for visual presentation of opening hours.
 */
export function groupByDays(schedules: OpeningHours["schedules"]) {
    const groups: { days: WeekDayKey[]; timeSlots: { openTime: string; closeTime: string }[] }[] = [];
    const seen = new Map<string, number>();

    for (const slot of schedules) {
        const sortedDays = [...slot.days].sort(
            (a, b) => WEEK_DAY_KEYS.indexOf(a) - WEEK_DAY_KEYS.indexOf(b)
        ) as WeekDayKey[];
        const key = sortedDays.join(",");

        const idx = seen.get(key);
        if (idx !== undefined) {
            groups[idx].timeSlots.push({ openTime: slot.openTime, closeTime: slot.closeTime });
        } else {
            seen.set(key, groups.length);
            groups.push({ days: sortedDays, timeSlots: [{ openTime: slot.openTime, closeTime: slot.closeTime }] });
        }
    }

    return groups;
}

// Argentina is UTC-3 with no DST — apply offset directly to UTC values.
export function nowArgentina(): { day: number; hours: number; minutes: number } {
  const now = new Date();
  let hours = now.getUTCHours() - 3;
  let day = now.getUTCDay();
  if (hours < 0) {
    hours += 24;
    day = (day + 6) % 7;
  }
  return { day, hours, minutes: now.getUTCMinutes() };
}

export function getTodaySchedule(
  hours: OpeningHours | null,
): { openTime: string; closeTime: string } | null {
  if (!hours) return null;
  if (hours.isOpen24Hours) return { openTime: "00:00", closeTime: "24:00" };

  const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
  const todayKey = DAY_KEYS[nowArgentina().day];

  for (const slot of hours.schedules) {
    if (slot.days.includes(todayKey as never)) {
      return { openTime: slot.openTime, closeTime: slot.closeTime };
    }
  }
  return null;
}

export function isOpenNow(
  schedule: { openTime: string; closeTime: string } | null,
): boolean {
  if (!schedule) return false;
  const { hours, minutes } = nowArgentina();
  const currentMinutes = hours * 60 + minutes;
  const [oh, om] = schedule.openTime.split(":").map(Number);
  const [ch, cm] = schedule.closeTime.split(":").map(Number);
  return currentMinutes >= oh * 60 + om && currentMinutes < ch * 60 + cm;
}

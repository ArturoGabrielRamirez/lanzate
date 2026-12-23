/**
 * Opening Hours Utilities
 *
 * Pure utility functions for opening hours validation and logic.
 */

import { WEEK_DAY_KEYS } from "@/features/stores/constants";
import { WEEK_DAY_KEY_BY_JS_DAY } from "@/features/stores/constants/create-branch-form";
import type { WeekDayKey } from "@/features/stores/constants/create-branch-form";
import type { OverlapError, TimeSlotGroup } from "@/features/stores/types/branch";
import type { OpeningHours } from "@/features/stores/types/branch";

function toMinutes(time: string): number {
    const [hh, mm] = time.split(":");
    return parseInt(hh, 10) * 60 + parseInt(mm, 10);
}

const DAY_ORDER: WeekDayKey[] = [
    "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
];

function getNextDay(day: WeekDayKey): WeekDayKey {
    return DAY_ORDER[(DAY_ORDER.indexOf(day) + 1) % 7];
}

type DayInterval = { day: WeekDayKey; start: number; end: number; idx: number };

// Overnight schedules produce two intervals: one for the start day and one for
// the next day (00:00 → closeTime). This lets us detect cross-day conflicts
// (e.g. a 20:00–19:00 schedule overlapping a 10:00–18:00 on the next day).
function expandSchedule(schedule: TimeSlotGroup, idx: number): DayInterval[] {
    const result: DayInterval[] = [];
    const openMin = toMinutes(schedule.openTime);
    const closeMin = toMinutes(schedule.closeTime);
    const isOvernight = closeMin < openMin && closeMin > 0;

    for (const day of schedule.days) {
        if (!isOvernight) {
            result.push({ day, start: openMin, end: closeMin, idx });
        } else {
            result.push({ day, start: openMin, end: 1440, idx });
            result.push({ day: getNextDay(day), start: 0, end: closeMin, idx });
        }
    }
    return result;
}

export function detectOverlaps(schedules: TimeSlotGroup[]): OverlapError[] {
    const errors: OverlapError[] = [];
    const seen = new Set<string>();

    const allIntervals = schedules.flatMap((s, i) => expandSchedule(s, i));

    const byDay = new Map<WeekDayKey, DayInterval[]>();
    for (const interval of allIntervals) {
        const list = byDay.get(interval.day) ?? [];
        list.push(interval);
        byDay.set(interval.day, list);
    }

    for (const [day, intervals] of byDay.entries()) {
        for (let a = 0; a < intervals.length; a++) {
            for (let b = a + 1; b < intervals.length; b++) {
                const ia = intervals[a];
                const ib = intervals[b];
                if (ia.idx === ib.idx) continue;

                if (ia.start < ib.end && ib.start < ia.end) {
                    const idxA = Math.min(ia.idx, ib.idx);
                    const idxB = Math.max(ia.idx, ib.idx);
                    const key = `${idxA}-${idxB}-${day}`;
                    if (!seen.has(key)) {
                        seen.add(key);
                        errors.push({ indexA: idxA, indexB: idxB, day });
                    }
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

export function groupConsecutiveDays(days: WeekDayKey[]): WeekDayKey[][] {
    const sortedDays = [...new Set(days)].sort(
        (a, b) => WEEK_DAY_KEYS.indexOf(a) - WEEK_DAY_KEYS.indexOf(b)
    );
    const groups: WeekDayKey[][] = [];

    for (const day of sortedDays) {
        const currentGroup = groups[groups.length - 1];
        const previousDay = currentGroup?.[currentGroup.length - 1];

        if (
            currentGroup &&
            previousDay !== undefined &&
            WEEK_DAY_KEYS.indexOf(day) === WEEK_DAY_KEYS.indexOf(previousDay) + 1
        ) {
            currentGroup.push(day);
        } else {
            groups.push([day]);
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

  const todayKey = WEEK_DAY_KEY_BY_JS_DAY[nowArgentina().day];

  for (const slot of hours.schedules) {
    if (slot.days.includes(todayKey)) {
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

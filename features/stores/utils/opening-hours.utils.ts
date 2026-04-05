/**
 * Opening Hours Utilities
 *
 * Pure utility functions for opening hours validation and logic.
 */

import type { OverlapError, TimeSlotGroup } from "@/features/stores/types/branch";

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

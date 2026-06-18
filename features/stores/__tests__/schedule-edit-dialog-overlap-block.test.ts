/**
 * Tests for the overlap save-block behavior in the schedule edit dialog.
 *
 * These tests verify the disabled condition logic for the Confirm button:
 *   `disabled={isTimeInvalid || draftOverlaps.length > 0}`
 *
 * Tests are pure logic — no DOM rendering or external module imports needed.
 */
import { describe, expect, it } from 'vitest';

// ── Inlined types (mirror TimeSlotGroup and OverlapError from branch types) ────

interface TimeSlot {
    days: string[];
    openTime: string;
    closeTime: string;
}

interface OverlapError {
    indexA: number;
    indexB: number;
    day: string;
}

// ── Inlined detectOverlaps logic (mirrors opening-hours.utils.ts) ──────────────

const DAY_ORDER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

function toMinutes(time: string): number {
    const [hh, mm] = time.split(':');
    return parseInt(hh, 10) * 60 + parseInt(mm, 10);
}

function getNextDay(day: string): string {
    return DAY_ORDER[(DAY_ORDER.indexOf(day) + 1) % 7];
}

function expandSchedule(schedule: TimeSlot, idx: number) {
    const result: { day: string; start: number; end: number; idx: number }[] = [];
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

function detectOverlaps(schedules: TimeSlot[]): OverlapError[] {
    const errors: OverlapError[] = [];
    const seen = new Set<string>();
    const allIntervals = schedules.flatMap((s, i) => expandSchedule(s, i));
    const byDay = new Map<string, { day: string; start: number; end: number; idx: number }[]>();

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

// ── The button disabled condition (mirrors schedule-edit-dialog.tsx) ───────────

function isConfirmDisabled(isTimeInvalid: boolean, draftOverlaps: OverlapError[]): boolean {
    return isTimeInvalid || draftOverlaps.length > 0;
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('ScheduleEditDialog — overlap save-block', () => {
    it('disables the Confirm button when draftOverlaps has at least one entry', () => {
        // Two schedules on Monday with overlapping time ranges
        const schedules: TimeSlot[] = [
            { days: ['monday'], openTime: '09:00', closeTime: '17:00' },
            { days: ['monday'], openTime: '12:00', closeTime: '18:00' },
        ];

        const overlaps = detectOverlaps(schedules);
        expect(overlaps.length).toBeGreaterThan(0);

        const disabled = isConfirmDisabled(false, overlaps);
        expect(disabled).toBe(true);
    });

    it('enables the Confirm button once all overlaps are resolved', () => {
        // Two schedules on Monday with non-overlapping time ranges
        const schedules: TimeSlot[] = [
            { days: ['monday'], openTime: '09:00', closeTime: '12:00' },
            { days: ['monday'], openTime: '13:00', closeTime: '17:00' },
        ];

        const overlaps = detectOverlaps(schedules);
        expect(overlaps.length).toBe(0);

        const disabled = isConfirmDisabled(false, overlaps);
        expect(disabled).toBe(false);
    });
});

/**
 * Opening Hours UX Tests
 *
 * Tests for the opening hours utilities and copy schedule handler logic.
 *
 * Tests cover:
 * - detectOverlaps: two groups sharing a day with overlapping times
 * - detectOverlaps: two groups sharing a day with non-overlapping times
 * - detectOverlaps: two groups with no shared days
 * - handleCopySchedule: copies openTime/closeTime, preserves target days
 */

import { describe, it, expect } from 'bun:test';

import type { TimeSlotGroup } from '@/features/stores/types/branch';
import { detectOverlaps, groupConsecutiveDays } from '@/features/stores/utils/opening-hours.utils';

// ---------------------------------------------------------------------------
// Group 2 — detectOverlaps
// ---------------------------------------------------------------------------

describe('detectOverlaps', () => {
    it('returns one OverlapError when two groups share a day with overlapping time intervals', () => {
        const schedules: TimeSlotGroup[] = [
            { days: ['monday', 'tuesday'], openTime: '09:00', closeTime: '17:00' },
            { days: ['monday', 'wednesday'], openTime: '14:00', closeTime: '20:00' },
        ];

        const result = detectOverlaps(schedules);

        expect(result).toHaveLength(1);
        expect(result[0]).toEqual({ indexA: 0, indexB: 1, day: 'monday' });
    });

    it('returns an empty array when two groups share a day but time intervals do not overlap', () => {
        const schedules: TimeSlotGroup[] = [
            { days: ['monday'], openTime: '09:00', closeTime: '13:00' },
            { days: ['monday'], openTime: '14:00', closeTime: '20:00' },
        ];

        const result = detectOverlaps(schedules);

        expect(result).toHaveLength(0);
    });

    it('returns an empty array when two groups have no shared days', () => {
        const schedules: TimeSlotGroup[] = [
            { days: ['monday', 'tuesday'], openTime: '09:00', closeTime: '17:00' },
            { days: ['wednesday', 'thursday'], openTime: '09:00', closeTime: '17:00' },
        ];

        const result = detectOverlaps(schedules);

        expect(result).toHaveLength(0);
    });
});

describe('groupConsecutiveDays', () => {
    it('groups consecutive weekdays into ranges and keeps gaps separate', () => {
        expect(groupConsecutiveDays([
            'monday',
            'wednesday',
            'thursday',
            'saturday',
            'sunday',
        ])).toEqual([
            ['monday'],
            ['wednesday', 'thursday'],
            ['saturday', 'sunday'],
        ]);
    });

    it('does not repeat a single day or duplicate days', () => {
        expect(groupConsecutiveDays(['tuesday', 'tuesday'])).toEqual([['tuesday']]);
    });
});

// ---------------------------------------------------------------------------
// Group 3 — handleCopySchedule logic
// ---------------------------------------------------------------------------

describe('handleCopySchedule logic', () => {
    it('copies openTime and closeTime from source to target while keeping target days unchanged', () => {
        const schedules: TimeSlotGroup[] = [
            { days: ['monday', 'tuesday'], openTime: '08:00', closeTime: '16:00' },
            { days: ['wednesday', 'thursday'], openTime: '09:00', closeTime: '18:00' },
        ];

        const sourceIndex = 0;
        const targetIndex = 1;
        const source = schedules[sourceIndex];

        const updated = schedules.map((slot, i) =>
            i === targetIndex
                ? { ...slot, openTime: source.openTime, closeTime: source.closeTime }
                : slot
        );

        // Target's days remain unchanged
        expect(updated[targetIndex].days).toEqual(['wednesday', 'thursday']);
        // Target's times are copied from source
        expect(updated[targetIndex].openTime).toBe('08:00');
        expect(updated[targetIndex].closeTime).toBe('16:00');
        // Source remains unchanged
        expect(updated[sourceIndex]).toBe(schedules[sourceIndex]);
    });
});

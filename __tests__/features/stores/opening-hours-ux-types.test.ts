/**
 * Opening Hours UX Redesign — Type Shape Tests
 *
 * Verifies that the refactored ScheduleCardProps and the new
 * ScheduleEditDialogProps expose the expected shape at compile time
 * and accept conforming runtime literals. These tests are purely
 * structural — they do not exercise component behavior.
 */

import { describe, it, expect } from 'bun:test';

import type {
    OverlapError,
    ScheduleCardProps,
    ScheduleEditDialogProps,
    TimeSlotGroup,
} from '@/features/stores/types/branch';

// Helper: build a default time slot group
function makeSlot(): TimeSlotGroup {
    return {
        days: ['monday', 'tuesday'],
        openTime: '09:00',
        closeTime: '18:00',
    };
}

describe('ScheduleCardProps shape', () => {
    it('accepts the new onEdit callback and omits legacy handlers', () => {
        const overlaps: OverlapError[] = [];
        const slot = makeSlot();

        // If any removed field were still required, this literal would not type-check.
        const props: ScheduleCardProps = {
            slot,
            index: 0,
            isLast: false,
            schedules: [slot],
            overlaps,
            onRemove: (_index: number) => { /* noop */ },
            onEdit: (_index: number) => { /* noop */ },
        };

        // Spot-check the runtime shape: no legacy keys leak in.
        const keys = Object.keys(props);
        expect(keys).toContain('onEdit');
        expect(keys).toContain('onRemove');
        expect(keys).not.toContain('onToggleDay');
        expect(keys).not.toContain('onTimeChange');
        expect(keys).not.toContain('onCopyTo');
        expect(keys).not.toContain('t');
    });
});

describe('ScheduleEditDialogProps shape', () => {
    it('exposes open, slot, index, schedules, onSave, onClose', () => {
        const slot = makeSlot();

        const props: ScheduleEditDialogProps = {
            open: true,
            slot,
            index: 0,
            schedules: [slot],
            onSave: (_draft: TimeSlotGroup) => { /* noop */ },
            onClose: () => { /* noop */ },
        };

        expect(props.open).toBe(true);
        expect(props.slot).toBe(slot);
        expect(props.index).toBe(0);
        expect(typeof props.onSave).toBe('function');
        expect(typeof props.onClose).toBe('function');
    });

    it('accepts "new" as the create-mode sentinel for index', () => {
        const slot = makeSlot();

        const props: ScheduleEditDialogProps = {
            open: true,
            slot,
            index: 'new',
            schedules: [],
            onSave: () => { /* noop */ },
            onClose: () => { /* noop */ },
        };

        expect(props.index).toBe('new');
    });
});

describe('TimeSlotGroup satisfies card and dialog prop contracts', () => {
    it('a single TimeSlotGroup can be passed as `slot` to both contracts', () => {
        const slot = makeSlot();

        const cardProps: ScheduleCardProps = {
            slot,
            index: 0,
            isLast: true,
            schedules: [slot],
            onRemove: () => { /* noop */ },
            onEdit: () => { /* noop */ },
        };

        const dialogProps: ScheduleEditDialogProps = {
            open: false,
            slot,
            index: 0,
            schedules: [slot],
            onSave: () => { /* noop */ },
            onClose: () => { /* noop */ },
        };

        // The same TimeSlotGroup reference is structurally valid in both shapes.
        expect(cardProps.slot).toBe(dialogProps.slot);
    });
});

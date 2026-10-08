/**
 * Opening Hours UX Redesign — Step Integration Tests
 *
 * Verifies the refactored OpeningHoursStep wires the new dialog flow:
 *  - "+ Add schedule" opens the dialog in create mode (no immediate append)
 *  - Confirming in create mode appends a slot
 *  - Cancelling in create mode leaves the list unchanged
 *  - Clicking an existing card opens the dialog pre-filled
 *
 * Mocks are kept minimal: next-intl, useCreateBranchContext, useFormStepSync,
 * and the ScheduleEditDialog (replaced with a deterministic stub that surfaces
 * the slot/index it received and exposes save/cancel buttons).
 */

import { render, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, mock } from 'bun:test';

import { OpeningHoursStep } from '@/features/stores/components/create-branch-form/steps/opening-hours-step';
import type { TimeSlotGroup } from '@/features/stores/types/branch';
import type { CreateBranchFormState } from '@/features/stores/types/create-branch-form.types';

// ── Translation mock ──────────────────────────────────────────────────────────
mock.module('next-intl', () => ({
    useTranslations: () => (key: string, values?: Record<string, unknown>) => {
        if (key === 'scheduleLabel' && values && 'n' in values) {
            return `Schedule ${values.n}`;
        }
        if (key === 'editSchedule' && values && 'n' in values) {
            return `Edit schedule ${values.n}`;
        }
        if (key === 'addSchedule') return 'Add schedule';
        if (key === 'open24Hours') return 'Open 24 hours';
        if (key === 'open24HoursHelper') return 'Always open';
        if (key === 'deleteSchedule') return 'Remove';
        if (key === 'noSchedule') return 'No schedule';
        if (key === 'overlapBadge') return 'Day conflict';
        if (key.startsWith('days.')) return key.slice('days.'.length);
        if (key.startsWith('daysFull.')) return `full-${key.slice('daysFull.'.length)}`;
        return key;
    },
}));

// ── Multi-step form hook (no-op) ──────────────────────────────────────────────
mock.module('@/features/global/multi-step-form/hooks', () => ({
    useFormStepSync: () => undefined,
}));

// ── CreateBranch context (in-memory store) ────────────────────────────────────
type Values = CreateBranchFormState;
const initialValues: Values = {
    basicInfo: { name: '', isMain: false },
    contact: { phone: '', email: '' },
    address: { address: '' },
    fulfillment: {
        supportsDelivery: true,
        supportsPickup: true,
        deliveryFlatRate: null,
        deliveryFreeAbove: null,
    },
    openingHours: {
        isOpen24Hours: false,
        schedules: [
            { days: ['monday'], openTime: '08:00', closeTime: '12:00' },
        ],
    },
    paymentMethods: [],
};

let mockState: Values;

mock.module(
    '@/features/stores/components/create-branch-form/create-branch-provider',
    () => ({
        useCreateBranchContext: () => ({
            values: mockState,
            setValues: (patch: Partial<Values>) => {
                mockState = { ...mockState, ...patch } as Values;
            },
            setStepValid: () => { /* noop */ },
        }),
    }),
);

// ── ScheduleEditDialog stub ───────────────────────────────────────────────────
// Captures the most recent props so tests can assert what the parent passed in.
let lastDialogProps: {
    open: boolean;
    slot: TimeSlotGroup;
    index: number | 'new';
} | null = null;
let savedDraft: TimeSlotGroup = {
    days: ['saturday'],
    openTime: '10:00',
    closeTime: '14:00',
};

mock.module(
    '@/features/stores/components/create-branch-form/schedule-edit-dialog',
    () => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const React = require('react') as typeof import('react');
        return {
            ScheduleEditDialog: (props: {
                open: boolean;
                slot: TimeSlotGroup;
                index: number | 'new';
                onSave: (draft: TimeSlotGroup) => void;
                onClose: () => void;
            }) => {
                lastDialogProps = {
                    open: props.open,
                    slot: props.slot,
                    index: props.index,
                };
                if (!props.open) return null;
                return React.createElement(
                    'div',
                    { 'data-testid': 'dialog-stub' },
                    React.createElement(
                        'button',
                        {
                            type: 'button',
                            'data-testid': 'dialog-stub-confirm',
                            onClick: () => {
                                props.onSave(savedDraft);
                                props.onClose();
                            },
                        },
                        'Confirm',
                    ),
                    React.createElement(
                        'button',
                        {
                            type: 'button',
                            'data-testid': 'dialog-stub-cancel',
                            onClick: () => props.onClose(),
                        },
                        'Cancel',
                    ),
                );
            },
        };
    },
);

// ── ScheduleCard stub (simple, deterministic) ─────────────────────────────────
mock.module(
    '@/features/stores/components/create-branch-form/schedule-card',
    () => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const React = require('react') as typeof import('react');
        return {
            ScheduleCard: ({
                index,
                onEdit,
            }: {
                index: number;
                onEdit: (idx: number) => void;
            }) =>
                React.createElement(
                    'button',
                    {
                        type: 'button',
                        'data-testid': `card-${index}`,
                        onClick: () => onEdit(index),
                    },
                    `Schedule ${index + 1}`,
                ),
        };
    },
);

// react-hook-form's useForm should also work; it's used minimally for typing.
// The Switch from shadcn is fine as-is.

// Imports must come AFTER mock.module calls.

afterEach(() => {
    cleanup();
    mockState = JSON.parse(JSON.stringify(initialValues));
    lastDialogProps = null;
    savedDraft = { days: ['saturday'], openTime: '10:00', closeTime: '14:00' };
});

// Reset state once before each test runs, since afterEach may run AFTER
// the first describe block. Ensure the first test starts with a clean slate.
mockState = JSON.parse(JSON.stringify(initialValues));

describe('OpeningHoursStep — refactored dialog wiring', () => {
    it('clicking "+ Add schedule" opens the dialog in create mode and does NOT append', () => {
        const { getByText } = render(<OpeningHoursStep />);

        const lengthBefore = mockState.openingHours.schedules.length;
        fireEvent.click(getByText('Add schedule'));

        expect(lengthBefore).toBe(mockState.openingHours.schedules.length);
        expect(lastDialogProps?.open).toBe(true);
        expect(lastDialogProps?.index).toBe('new');
    });

    it('confirming in create mode appends the draft to the schedules list', () => {
        const { getByText, getByTestId } = render(<OpeningHoursStep />);

        const lengthBefore = mockState.openingHours.schedules.length;
        fireEvent.click(getByText('Add schedule'));
        fireEvent.click(getByTestId('dialog-stub-confirm'));

        expect(mockState.openingHours.schedules.length).toBe(lengthBefore + 1);
        expect(mockState.openingHours.schedules.at(-1)).toEqual(savedDraft);
    });

    it('cancelling in create mode does not change the schedules list', () => {
        const { getByText, getByTestId } = render(<OpeningHoursStep />);

        const lengthBefore = mockState.openingHours.schedules.length;
        fireEvent.click(getByText('Add schedule'));
        fireEvent.click(getByTestId('dialog-stub-cancel'));

        expect(mockState.openingHours.schedules.length).toBe(lengthBefore);
    });

    it("clicking a compact card's body opens the dialog pre-filled with that slot's data", () => {
        const { getByTestId } = render(<OpeningHoursStep />);

        fireEvent.click(getByTestId('card-0'));

        expect(lastDialogProps?.open).toBe(true);
        expect(lastDialogProps?.index).toBe(0);
        expect(lastDialogProps?.slot).toEqual(
            mockState.openingHours.schedules[0],
        );
    });
});

/**
 * Opening Hours UX Redesign — Component Tests
 *
 * Tests for the two new components:
 *  - ScheduleCard: compact, click-to-edit summary row
 *  - ScheduleEditDialog: draft-state Dialog with day toggles and wheel pickers
 *
 * Uses @testing-library/react over happy-dom; next-intl is mocked to return
 * stable strings so we can assert exact text. Queries come from the render
 * result rather than the global `screen` helper (which is unreliable in this
 * bun + happy-dom setup).
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

// ── next-intl mock ────────────────────────────────────────────────────────────
// Returns the dotted key for unknown lookups. For `scheduleLabel` and
// `editSchedule` it interpolates the `n` value so tests can assert exact text.
mock.module('next-intl', () => ({
    useTranslations: (namespace?: string) =>
        (key: string, values?: Record<string, unknown>) => {
            const full = namespace ? `${namespace}.${key}` : key;
            if (key === 'scheduleLabel' && values && 'n' in values) {
                return `Schedule ${values.n}`;
            }
            if (key === 'editSchedule' && values && 'n' in values) {
                return `Edit schedule ${values.n}`;
            }
            if (key === 'deleteSchedule') return 'Remove';
            if (key === 'overlapBadge') return 'Day conflict';
            if (key === 'overlap' && values) {
                return `${values.day} conflicts with group ${values.otherIndex}`;
            }
            if (key.startsWith('days.')) return key.slice('days.'.length);
            if (key.startsWith('daysFull.')) return `full-${key.slice('daysFull.'.length)}`;
            if (key === 'openTime') return 'Opens';
            if (key === 'closeTime') return 'Closes';
            if (key === 'cancel') return 'Cancel';
            if (key === 'confirm') return 'Confirm';
            return full;
        },
}));

// Stub out the wheel picker library so we don't depend on its CSS / DOM in tests.
mock.module('@/features/shadcn/components/wheel-picker', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const React = require('react') as typeof import('react');
    return {
        WheelPickerWrapper: ({ children }: { children: React.ReactNode }) =>
            React.createElement('div', { 'data-testid': 'wheel-picker-wrapper' }, children),
        WheelPicker: () =>
            React.createElement('div', { 'data-testid': 'wheel-picker' }, null),
    };
});

// Stub the Dialog primitives so child content always renders inline
// (no portal, no animations) for assertion simplicity.
mock.module('@/features/global/components/dialog/dialog', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const React = require('react') as typeof import('react');
    return {
        Dialog: ({ open, children }: { open?: boolean; children: React.ReactNode }) =>
            open
                ? React.createElement('div', { 'data-testid': 'dialog-root' }, children)
                : null,
        DialogContent: ({ children }: { children: React.ReactNode }) =>
            React.createElement('div', { 'data-testid': 'dialog-content' }, children),
        DialogHeader: ({ children }: { children: React.ReactNode }) =>
            React.createElement('div', null, children),
        DialogTitle: ({ children }: { children: React.ReactNode }) =>
            React.createElement('h2', null, children),
        DialogDescription: ({ children }: { children: React.ReactNode }) =>
            React.createElement('p', null, children),
        DialogFooter: ({ children }: { children: React.ReactNode }) =>
            React.createElement('div', null, children),
    };
});

// Stub the tooltip so children always render flatly.
mock.module('@/features/global/components/tooltip/tooltip', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const React = require('react') as typeof import('react');
    return {
        Tooltip: ({ children }: { children: React.ReactNode }) =>
            React.createElement(React.Fragment, null, children),
        TooltipTrigger: ({ children }: { children: React.ReactNode }) => children,
        TooltipContent: ({ children }: { children: React.ReactNode }) =>
            React.createElement('span', null, children),
        TooltipProvider: ({ children }: { children: React.ReactNode }) => children,
    };
});

// Imports must come AFTER mock.module calls.
import { render, fireEvent, cleanup } from '@/__tests__/helpers/render-with-intl';
import { ScheduleCard } from '@/features/stores/components/create-branch-form/schedule-card';
import { ScheduleEditDialog } from '@/features/stores/components/create-branch-form/schedule-edit-dialog';
import type { TimeSlotGroup } from '@/features/stores/types/branch';

afterEach(() => {
    cleanup();
});

function makeSlot(overrides: Partial<TimeSlotGroup> = {}): TimeSlotGroup {
    return {
        days: ['monday', 'tuesday'],
        openTime: '09:00',
        closeTime: '18:00',
        ...overrides,
    };
}

// ── ScheduleCard ──────────────────────────────────────────────────────────────

describe('ScheduleCard', () => {
    it('renders the schedule label, time range, and day pills', () => {
        const slot = makeSlot();
        const { getByText, container } = render(
            <ScheduleCard
                slot={slot}
                index={0}
                isLast={false}
                schedules={[slot]}
                onEdit={() => { /* noop */ }}
                onRemove={() => { /* noop */ }}
            />,
        );

        expect(getByText('Schedule 1')).toBeDefined();
        expect(getByText(/09:00.*–.*18:00/)).toBeDefined();
        // Day pills (short labels): only the days of the slot render, not all seven.
        const shortLabels = container.querySelectorAll('span');
        const dayPillTexts = Array.from(shortLabels)
            .map((el) => el.textContent ?? '')
            .filter((t) => ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].includes(t));
        expect(dayPillTexts).toEqual(['mon', 'tue']);
    });

    it('calls onEdit when the card body is clicked', () => {
        const slot = makeSlot();
        let calledIndex = -1;
        const { getByLabelText } = render(
            <ScheduleCard
                slot={slot}
                index={2}
                isLast={false}
                schedules={[slot]}
                onEdit={(idx) => { calledIndex = idx; }}
                onRemove={() => { /* noop */ }}
            />,
        );

        const cardButton = getByLabelText('Edit schedule 3');
        fireEvent.click(cardButton);
        expect(calledIndex).toBe(2);
    });

    it('asks for confirmation when the trash button is clicked, without editing or removing yet', () => {
        const slot = makeSlot();
        let editCalled = false;
        let removeCalledIndex = -1;
        const { getByLabelText, queryByTestId } = render(
            <ScheduleCard
                slot={slot}
                index={1}
                isLast={false}
                schedules={[slot, slot]}
                onEdit={() => { editCalled = true; }}
                onRemove={(idx) => { removeCalledIndex = idx; }}
            />,
        );

        expect(queryByTestId('dialog-root')).toBeNull();

        fireEvent.click(getByLabelText('Remove'));

        // The click opens the confirmation and does not bubble up to the card (no edit)
        expect(queryByTestId('dialog-root')).not.toBeNull();
        expect(editCalled).toBe(false);
        expect(removeCalledIndex).toBe(-1);
    });

    it('removes the schedule once the confirmation is accepted', () => {
        const slot = makeSlot();
        let removeCalledIndex = -1;
        const { getByLabelText, getByTestId } = render(
            <ScheduleCard
                slot={slot}
                index={1}
                isLast={false}
                schedules={[slot, slot]}
                onEdit={() => { /* noop */ }}
                onRemove={(idx) => { removeCalledIndex = idx; }}
            />,
        );

        fireEvent.click(getByLabelText('Remove'));

        // The dialog footer holds the cancel button first and the confirm button last
        const dialogButtons = getByTestId('dialog-content').querySelectorAll('button');
        fireEvent.click(dialogButtons[dialogButtons.length - 1]);

        expect(removeCalledIndex).toBe(1);
    });

    it('disables the trash button when isLast is true', () => {
        const slot = makeSlot();
        const { getByLabelText } = render(
            <ScheduleCard
                slot={slot}
                index={0}
                isLast={true}
                schedules={[slot]}
                onEdit={() => { /* noop */ }}
                onRemove={() => { /* noop */ }}
            />,
        );

        const removeButton = getByLabelText('Remove') as HTMLButtonElement;
        expect(removeButton.disabled).toBe(true);
    });

    it('shows the overlap warning when overlaps is non-empty', () => {
        const slot = makeSlot();
        const { getByLabelText } = render(
            <ScheduleCard
                slot={slot}
                index={0}
                isLast={false}
                schedules={[slot, slot]}
                overlaps={[{ indexA: 0, indexB: 1, day: 'monday' }]}
                onEdit={() => { /* noop */ }}
                onRemove={() => { /* noop */ }}
            />,
        );

        expect(getByLabelText('Day conflict')).toBeDefined();
    });
});

// ── ScheduleEditDialog ────────────────────────────────────────────────────────

describe('ScheduleEditDialog', () => {
    it('renders day-toggle badges and both wheel picker panels in the dialog body', () => {
        const slot = makeSlot();
        const { getAllByTestId, getByText } = render(
            <ScheduleEditDialog
                open={true}
                slot={slot}
                index={0}
                schedules={[slot]}
                onSave={() => { /* noop */ }}
                onClose={() => { /* noop */ }}
            />,
        );

        expect(getAllByTestId('wheel-picker-wrapper').length).toBe(2);
        expect(getAllByTestId('wheel-picker').length).toBe(4);
        expect(getByText('Opens')).toBeDefined();
        expect(getByText('Closes')).toBeDefined();
    });

    it('calls onClose (not onSave) when Cancel is pressed', () => {
        const slot = makeSlot();
        let closeCalled = false;
        let saveCalled = false;
        const { getByText } = render(
            <ScheduleEditDialog
                open={true}
                slot={slot}
                index={0}
                schedules={[slot]}
                onSave={() => { saveCalled = true; }}
                onClose={() => { closeCalled = true; }}
            />,
        );

        fireEvent.click(getByText('Cancel'));
        expect(closeCalled).toBe(true);
        expect(saveCalled).toBe(false);
    });

    it('calls onSave with the current draft and then onClose when Confirm is pressed', () => {
        const slot = makeSlot();
        const captured: { draft: TimeSlotGroup | null } = { draft: null };
        let closeCalled = false;
        const { getByText } = render(
            <ScheduleEditDialog
                open={true}
                slot={slot}
                index={0}
                schedules={[slot]}
                onSave={(draft) => { captured.draft = draft; }}
                onClose={() => { closeCalled = true; }}
            />,
        );

        fireEvent.click(getByText('Confirm'));
        expect(captured.draft).not.toBeNull();
        expect(captured.draft?.openTime).toBe('09:00');
        expect(captured.draft?.closeTime).toBe('18:00');
        expect(closeCalled).toBe(true);
    });
});

/**
 * Branch Types
 *
 * Type definitions for branch entities.
 * Data layer input types are in types/data.ts.
 */

import type { BranchCashBlockers } from '@/features/cash-registers/types/cash-registers.types';
import type { WeekDayKey } from '@/features/stores/constants/create-branch-form';

import type { Branch } from '@prisma/client';

/**
 * A time slot group covering one or more days with shared open/close times.
 */
export interface TimeSlotGroup {
    days: WeekDayKey[];
    openTime: string; // "HH:mm"
    closeTime: string; // "HH:mm"
}

/**
 * Opening Hours structure
 */
export interface OpeningHours {
    isOpen24Hours: boolean;
    schedules: TimeSlotGroup[];
}

/**
 * Represents a detected time overlap between two schedule groups sharing a day.
 */
export type OverlapError = {
    indexA: number;
    indexB: number;
    day: WeekDayKey;
};

/**
 * Props for the compact ScheduleCard component shown in OpeningHoursStep.
 *
 * Clicking the card body opens the ScheduleEditDialog for editing. Day toggles
 * and time pickers live inside the dialog, not on the card itself.
 */
export type ScheduleCardProps = {
    slot: TimeSlotGroup;
    index: number;
    isLast: boolean;
    schedules: TimeSlotGroup[];
    onRemove: (index: number) => void;
    onEdit: (index: number) => void;
    overlaps?: OverlapError[]; // conflicts involving this card's index
};

/**
 * Props for the ScheduleEditDialog component.
 *
 * Holds draft state internally; emits the final TimeSlotGroup via onSave when
 * the user confirms. onClose is called for both Cancel and successful save.
 *
 * `index` is `"new"` when creating a new schedule, otherwise the position of
 * the schedule being edited in the schedules array.
 */
export type ScheduleEditDialogProps = {
    open: boolean;
    slot: TimeSlotGroup;
    index: number | "new";
    schedules: TimeSlotGroup[];
    onSave: (draft: TimeSlotGroup) => void;
    onClose: () => void;
};

/**
 * Re-export Prisma type for convenience
 */
export type { Branch };

/**
 * Branch with Decimal fields converted to primitives for client-safe transfer.
 * Omits both Decimal columns and replaces them with number | null.
 */
export type SerializedBranch = Omit<Branch, 'deliveryFlatRate' | 'deliveryFreeAbove'> & {
    deliveryFlatRate: number | null;
    deliveryFreeAbove: number | null;
};

/**
 * How to resolve a branch's current stock when it's being archived.
 * Only required when the branch actually has stock > 0 in some variant.
 */
export type BranchStockResolutionInput =
    | { type: 'transfer'; destinationBranchId: string }
    | { type: 'discard' };

/**
 * One line of the cash blockers the delete-branch dialog lists: the flag on `BranchCashBlockers` that turns it on
 * and the `store.branches.deleteFlow` message that explains it.
 */
export interface BranchCashBlockerItem {
    key: keyof Pick<BranchCashBlockers, 'hasOpenShifts' | 'hasCashInRegisters' | 'hasPendingSupplierPayments'>;
    messageKey: 'cashBlockerOpenShifts' | 'cashBlockerCash' | 'cashBlockerSupplierPayments';
}

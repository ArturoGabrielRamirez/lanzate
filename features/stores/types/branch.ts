/**
 * Branch Types
 *
 * Type definitions for branch entities.
 * Data layer input types are in types/data.ts.
 */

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
 * Props for the TimePickerField component.
 * Pure callback-based — no RHF dependency.
 */
export type TimePickerFieldProps = {
    value: string; // "HH:mm"
    onChange: (value: string) => void;
};

/**
 * Represents a detected time overlap between two schedule groups sharing a day.
 */
export type OverlapError = {
    indexA: number;
    indexB: number;
    day: WeekDayKey;
};

/**
 * Props for the CopyScheduleButton component.
 */
export type CopyScheduleButtonProps = {
    sourceIndex: number;
    schedules: TimeSlotGroup[];
    onCopy: (targetIndex: number) => void;
};

/**
 * Props for the TimeSpinner sub-component inside TimePickerField.
 */
export type TimeSpinnerProps = {
    value: number;
    min: number;
    max: number;
    label: string;
    onChange: (value: number) => void;
};

/**
 * Props for the ScheduleCard sub-component in OpeningHoursStep.
 */
export type ScheduleCardProps = {
    slot: TimeSlotGroup;
    index: number;
    isLast: boolean;
    schedules: TimeSlotGroup[];
    onToggleDay: (index: number, day: WeekDayKey) => void;
    onTimeChange: (index: number, field: 'openTime' | 'closeTime', value: string) => void;
    onRemove: (index: number) => void;
    onCopyTo: (sourceIndex: number, targetIndex: number) => void;
    overlaps?: OverlapError[]; // conflicts involving this card's index
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    t: (key: string, values?: any) => string;
};

/**
 * Re-export Prisma type for convenience
 */
export type { Branch };

/**
 * Branch with Decimal fields converted to primitives for client-safe transfer.
 */
export type SerializedBranch = Omit<Branch, 'deliveryFlatRate'> & { deliveryFlatRate: number | null };

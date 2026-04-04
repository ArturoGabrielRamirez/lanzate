/**
 * Branch Types
 *
 * Type definitions for branch entities.
 * Data layer input types are in types/data.ts.
 */

import type { Branch } from '@prisma/client';
import type { WeekDayKey } from '@/features/stores/constants/create-branch-form';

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
 * Props for the ScheduleCard sub-component in OpeningHoursStep.
 */
export type ScheduleCardProps = {
    slot: TimeSlotGroup;
    index: number;
    isLast: boolean;
    onToggleDay: (index: number, day: WeekDayKey) => void;
    onTimeChange: (index: number, field: 'openTime' | 'closeTime', value: string) => void;
    onRemove: (index: number) => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    t: (key: string, values?: any) => string;
};

/**
 * Re-export Prisma type for convenience
 */
export type { Branch };

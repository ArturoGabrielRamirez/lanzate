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
 * Re-export Prisma type for convenience
 */
export type { Branch };

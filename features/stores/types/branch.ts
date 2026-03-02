/**
 * Branch Types
 *
 * Type definitions for branch entities.
 * Data layer input types are in types/data.ts.
 */

import type { Branch } from '@prisma/client';

/**
 * Opening Hours structure
 */
export interface DaySchedule {
    isOpen: boolean;
    openTime: string; // "HH:mm"
    closeTime: string; // "HH:mm"
}

export type OpeningHours = {
    monday: DaySchedule;
    tuesday: DaySchedule;
    wednesday: DaySchedule;
    thursday: DaySchedule;
    friday: DaySchedule;
    saturday: DaySchedule;
    sunday: DaySchedule;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any;
};

/**
 * Re-export Prisma type for convenience
 */
export type { Branch };

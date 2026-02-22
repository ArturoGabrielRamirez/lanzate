/**
 * Branch Types
 *
 * Type definitions for branch data layer functions.
 * Uses Prisma types directly for consistency and type safety.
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
 * Input types for data operations
 */

export interface CreateBranchDataInput {
    name: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    openingHours?: OpeningHours;
    isMain?: boolean;
    storeId: string;
}

/**
 * Use Partial of CreateBranchDataInput for update operations,
 * but ensure ID is provided or handled by the function signature.
 */
export type UpdateBranchDataInput = Partial<Omit<CreateBranchDataInput, 'storeId'>>;

/**
 * Re-export Prisma type for convenience
 */
export type { Branch };

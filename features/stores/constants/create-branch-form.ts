/**
 * Create Branch Form Constants
 * 
 * Constants for the multi-step branch creation form.
 */

import type { CreateBranchFormState } from '@/features/stores/types/create-branch-form.types';

/**
 * Total number of steps in the create branch form
 * 
 * Steps:
 * 1. Basic Info - Name, isMain
 * 2. Contact - Phone, email
 * 3. Address - Physical address
 * 4. Inventory - Initial stock assignment
 */
export const CREATE_BRANCH_TOTAL_STEPS = 4;

/**
 * Ordered list of week days used in opening hours
 */
export const WEEK_DAY_KEYS = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
] as const;

export type WeekDayKey = typeof WEEK_DAY_KEYS[number];

/**
 * Initial form values for branch creation
 */
export const CREATE_BRANCH_INITIAL_VALUES: CreateBranchFormState = {
    basicInfo: {
        name: "",
        isMain: false,
    },
    contact: {
        phone: "",
        email: "",
    },
    address: {
        address: "",
    },
    inventory: {
        initialStock: [],
    },
    openingHours: {
        monday: { isOpen: true, openTime: "09:00", closeTime: "18:00" },
        tuesday: { isOpen: true, openTime: "09:00", closeTime: "18:00" },
        wednesday: { isOpen: true, openTime: "09:00", closeTime: "18:00" },
        thursday: { isOpen: true, openTime: "09:00", closeTime: "18:00" },
        friday: { isOpen: true, openTime: "09:00", closeTime: "18:00" },
        saturday: { isOpen: false, openTime: "09:00", closeTime: "13:00" },
        sunday: { isOpen: false, openTime: "09:00", closeTime: "13:00" },
    },
};

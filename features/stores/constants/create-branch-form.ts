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
 * 4. Fulfillment - Delivery/pickup support and delivery rates
 * 5. Opening Hours - Schedule configuration
 * 6. Payment Methods - Payment method toggles and surcharge rates
 */
export const CREATE_BRANCH_TOTAL_STEPS = 6;

/**
 * Ordered list of week days used in opening hours
 */
export const DAY_KEYS_BY_INDEX = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
] as const;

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

/** Day names indexed like `Date#getDay()` (0 = Sunday): how a schedule's `days` are saved. */
export const WEEK_DAY_KEY_BY_JS_DAY: readonly WeekDayKey[] = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
];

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
    fulfillment: {
        supportsDelivery: true,
        supportsPickup: true,
        deliveryFlatRate: null,
        deliveryFreeAbove: null,
    },
    openingHours: {
        isOpen24Hours: false,
        schedules: [
            {
                days: ["monday", "tuesday", "wednesday", "thursday", "friday"],
                openTime: "09:00",
                closeTime: "18:00",
            },
        ],
    },
    paymentMethods: [],
};

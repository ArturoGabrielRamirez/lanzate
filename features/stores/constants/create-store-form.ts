/**
 * Create Store Form Constants
 * 
 * Constants for the multi-step store creation form.
 */

import type { CreateStoreFormState } from '@/features/stores/types/create-store-form.types';

/**
 * Total number of steps in the create store form
 * 
 * Steps:
 * 1. Basic Info - Name, Description, Subdomain
 * 2. Contact - Phone, email (for main branch)
 * 3. Settings - Initial configuration
 */
export const CREATE_STORE_TOTAL_STEPS = 3;

/**
 * Initial form values for store creation
 */
export const CREATE_STORE_INITIAL_VALUES: CreateStoreFormState = {
    basicInfo: {
        name: "",
        description: "",
        subdomain: "",
    },
    contact: {
        phone: "",
        email: "",
    },
    settings: {
        isPublic: true,
    },
};

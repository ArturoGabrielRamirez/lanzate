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
 * 1. Basic Info   - Name, Description, Subdomain
 * 2. Media        - Logo and cover image
 * 3. Contact      - Phone, email (for main branch)
 * 4. Fulfillment  - Delivery/pickup support for the main branch
 * 5. Settings     - Initial configuration
 */
export const CREATE_STORE_TOTAL_STEPS = 5;

/**
 * Initial form values for store creation
 */
export const CREATE_STORE_INITIAL_VALUES: CreateStoreFormState = {
    basicInfo: {
        name: "",
        description: "",
        subdomain: "",
    },
    media: {
        logo: [],
        banner: [],
    },
    contact: {
        phone: "",
        email: "",
    },
    fulfillment: {
        supportsDelivery: true,
        supportsPickup: true,
        deliveryFlatRate: null,
        deliveryFreeAbove: null,
    },
    settings: {
        isPublic: true,
        taxRate: null,
    },
};

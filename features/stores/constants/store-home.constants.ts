/** Quick-access tiles of the store home (new sale, MercadoPago, products, employees, branches, campaigns, analytics, expiry). */
export const STORE_HOME_SKELETON_TILES = 8;

/** Setup-checklist cards beside the tiles, one per branch with pending steps, each with this many step rows (contact, address...). */
export const STORE_HOME_SKELETON_CHECKLIST_STEPS = [1, 2] as const;

/** Warning cards under the checklists (a branch without payment methods, for example). */
export const STORE_HOME_SKELETON_WARNINGS = 1;

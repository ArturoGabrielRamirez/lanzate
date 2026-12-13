/**
 * Ids of the first-time guides. Each one is also the name of its `localStorage` flag
 * (`guideStorageId`), so the flag shares the `onboarding-tour-completed-` prefix of the tours.
 */
export const GUIDE_IDS = {
  welcomeDialog: 'welcome-dialog',
  storeCreated: 'store-created',
  storeModelDialog: 'store-model-dialog',
  productModelDialog: 'product-model-dialog',
  productCreatedCallout: 'product-created-callout',
} as const;

/**
 * Ids the guide manager knows the two tours by. They are claim ids only: the tours keep their
 * own flags (`dashboard`, `operations`), so these are NOT run through `guideStorageId`.
 */
export const TOUR_CLAIM_IDS = {
  dashboardTour: 'dashboard-tour',
  operationsTour: 'operations-tour',
} as const;

/** Who gets the turn when several overlay guides are eligible at once: the lowest number wins. */
export const GUIDE_PRIORITY = {
  storeCreated: 5,
  welcomeDialog: 10,
  dashboardTour: 20,
  operationsTour: 30,
} as const;

/** An account younger than this counts as "recent" (decision D1: the tour auto-starts only for them). */
export const GUIDE_NEW_ACCOUNT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

/** Safety net of "store ready": if the route never changes after the navigation request, the turn is released anyway. */
export const STORE_CREATED_RELEASE_TIMEOUT_MS = 10_000;

/** Name of the completion flag of a guide (the tour id passed to `onboarding-storage`). */
export function guideStorageId(id: string): string {
  return `guide-${id}`;
}

/**
 * Public Activity Types Constants
 *
 * Defines which ActivityLog action values are visible to non-owner viewers
 * on the public profile Activity tab. Only social and purchase events are
 * shown publicly — auth, billing, and internal admin actions are excluded.
 *
 * These values correspond to the `action` field in the ActivityLog model.
 */

/**
 * Activity action strings visible on a public profile Activity tab.
 *
 * Includes:
 * - Store creation (they opened a store — social milestone)
 * - Order events (purchase activity)
 * - Review creation (social/community contribution)
 *
 * Excludes all auth, billing, password, email-change, inventory,
 * product management, and media action types.
 */
export const PUBLIC_ACTIVITY_TYPES: string[] = [
  'STORE_CREATED',
  'ORDER_CREATED',
  'ORDER_COMPLETED',
  'REVIEW_CREATED',
];

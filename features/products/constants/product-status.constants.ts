/** All valid product status values. */
export const PRODUCT_STATUSES = ['ACTIVE', 'DRAFT', 'ARCHIVED'] as const;

/** Maps product status to the Badge variant used in UI. */
export const PRODUCT_STATUS_BADGE_VARIANTS = {
  ACTIVE: 'default',
  DRAFT: 'outline',
  ARCHIVED: 'outline',
} as const;

/**
 * Maps product status to Badge variant used in the edit product dialog header.
 * Shows the current status of the product being edited.
 */
export const PRODUCT_EDIT_STATUS_BADGE_VARIANTS = {
  DRAFT: 'secondary',
  ACTIVE: 'default',
  ARCHIVED: 'outline',
} as const;

/** Default status when creating a new product. */
export const PRODUCT_DEFAULT_STATUS = 'ACTIVE';

/** Status required for a product to be publicly visible in the storefront. */
export const PRODUCT_STATUS_ACTIVE = 'ACTIVE';

/** Initial status for a newly submitted review (awaiting moderation). */
export const REVIEW_STATUS_PENDING = 'PENDING';

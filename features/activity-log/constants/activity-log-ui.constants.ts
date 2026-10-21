/**
 * Activity Log UI Constants
 *
 * Default values, pagination options, and human-readable action label mappings
 * for the activity log feature.
 */

/**
 * Default filter and pagination values for the activity log viewer.
 * These match the nuqs param defaults used in ActivityLogContainer.
 */
export const ACTIVITY_LOG_DEFAULTS = {
  SEARCH: '',
  ENTITY_TYPE: '',
  DATE_FROM: '',
  DATE_TO: '',
  PAGE: 1,
  PAGE_SIZE: 5,
} as const;

export const ENTITY_ROUTES: Record<string, (subdomain: string, entityId: string) => string> = {
  ORDER: (subdomain, entityId) => `/s/${subdomain}/orders/${entityId}`,
  PRODUCT: (subdomain, entityId) => `/s/${subdomain}/products/${entityId}`,
  BRANCH: (subdomain, entityId) => `/s/${subdomain}/operations/branches/${entityId}`,
  EMPLOYEE: (subdomain, entityId) => `/stores/${subdomain}/operations/employees/${entityId}`,
};

/**
 * Human-readable display labels for each ACTIVITY_ACTIONS constant.
 * Keys must match the string values in ACTIVITY_ACTIONS exactly.
 */
export const ACTION_LABELS: Record<string, string> = {
  // User
  USER_SIGNUP: 'User signed up',
  USER_LOGIN: 'User logged in',
  USER_LOGOUT: 'User logged out',
  PASSWORD_RESET_REQUEST: 'Password reset requested',
  PASSWORD_RESET_COMPLETE: 'Password reset completed',
  PASSWORD_CHANGE: 'Password changed',
  PASSWORD_SETUP: 'Password set up',
  PROFILE_UPDATE: 'Profile updated',
  // Store
  STORE_CREATED: 'Store created',
  STORE_UPDATED: 'Store updated',
  STORE_STATUS_UPDATED: 'Store status updated',
  STORE_DELETED: 'Store deleted',
  // Branch
  BRANCH_CREATED: 'Branch created',
  BRANCH_UPDATED: 'Branch updated',
  BRANCH_DELETED: 'Branch deleted',
  // Product
  PRODUCT_CREATED: 'Product created',
  PRODUCT_UPDATED: 'Product updated',
  PRODUCT_STATUS_UPDATED: 'Product status updated',
  PRODUCT_DELETED: 'Product deleted',
  PRODUCT_AI_CREATED: 'Product created by AI',
  PRODUCT_BULK_UPDATED: 'Products bulk updated',
  // Variant
  VARIANT_UPDATED: 'Variant updated',
  VARIANT_DELETED: 'Variant deleted',
  // Inventory
  INVENTORY_UPDATED: 'Inventory updated',
  // Bundle
  BUNDLE_CREATED: 'Bundle created',
  BUNDLE_UPDATED: 'Bundle updated',
  BUNDLE_DELETED: 'Bundle deleted',
  // Subscription
  SUBSCRIPTION_CHECKOUT: 'Subscription checkout',
  PLAN_CHANGED: 'Plan changed',
  // Media
  MEDIA_UPLOADED: 'Media uploaded',
  MEDIA_DELETED: 'Media deleted',
  // Email
  EMAIL_CHANGE_REQUEST: 'Email change requested',
  EMAIL_CHANGE_CANCELLED: 'Email change cancelled',
  EMAIL_CHANGE_COMPLETED: 'Email change completed',
  // Review
  REVIEW_CREATED: 'Review created',
  // Order
  ORDER_CREATED: 'Order created',
  ORDER_UPDATED: 'Order updated',
  ORDER_COMPLETED: 'Order completed',
  ORDER_CANCELLED: 'Order cancelled',
  ORDER_REFUNDED: 'Order refunded',
  // Employee
  EMPLOYEE_INVITED: 'Empleado invitado',
  EMPLOYEE_ACCEPTED: 'Invitación aceptada',
  EMPLOYEE_CANCELLED: 'Invitación cancelada',
  EMPLOYEE_UPDATED: 'Empleado actualizado',
  EMPLOYEE_REMOVED: 'Empleado removido',
} as const;

/**
 * Color classes applied to the entity-type Badge per entity type.
 * Falls back to neutral when the entity type is not explicitly mapped.
 */
export const ENTITY_BADGE_CLASS: Record<string, string> = {
  ORDER: 'bg-blue-100 text-blue-700 border-blue-200',
  PRODUCT: 'bg-green-100 text-green-700 border-green-200',
  BRANCH: 'bg-orange-100 text-orange-700 border-orange-200',
  USER: 'bg-purple-100 text-purple-700 border-purple-200',
  EMPLOYEE: 'bg-teal-100 text-teal-700 border-teal-200',
};

export const FALLBACK_BADGE_CLASS = 'bg-muted text-muted-foreground border-border';

export const ACTIVITY_LOG_SKELETON_ROWS = 5;

/** Grid template shared by the activity log table header and rows. */
export const ACTIVITY_LOG_ROW_GRID_CLASSNAME = 'md:grid-cols-[2fr_1.5fr_1fr_1fr_1fr_80px]';

/**
 * Access Permission Constants
 *
 * Canonical list of permission identifiers used by AccessGate / access checks.
 */

export const ACCESS_PERMISSIONS = {
  PRODUCTS_AI_CREATE: 'products:ai:create',
  PRODUCTS_AI_SCAN: 'products:ai:scan',
} as const;

export type AccessPermission =
  (typeof ACCESS_PERMISSIONS)[keyof typeof ACCESS_PERMISSIONS];


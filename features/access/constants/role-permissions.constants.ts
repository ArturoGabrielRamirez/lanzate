/**
 * Role Permission Map
 *
 * Maps subscription tiers (AccountType) to permission sets.
 */

import { ACCESS_PERMISSIONS } from '@/features/access/constants/permissions.constants';
import type { RolePermissionMap } from '@/features/access/types/access';
import { ACCOUNT_TYPES } from '@/features/subscriptions/config';

export const ROLE_PERMISSION_MAP: RolePermissionMap = {
  [ACCOUNT_TYPES.FREE]: [
    ACCESS_PERMISSIONS.PRODUCTS_AI_CREATE,
    ACCESS_PERMISSIONS.PRODUCTS_AI_SCAN,
  ],
  [ACCOUNT_TYPES.PRO]: [
    ACCESS_PERMISSIONS.PRODUCTS_AI_CREATE,
    ACCESS_PERMISSIONS.PRODUCTS_AI_SCAN,
  ],
  [ACCOUNT_TYPES.ENTERPRISE]: [
    ACCESS_PERMISSIONS.PRODUCTS_AI_CREATE,
    ACCESS_PERMISSIONS.PRODUCTS_AI_SCAN,
  ],
} as const;


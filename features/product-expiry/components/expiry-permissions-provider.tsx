'use client';

import { useMemo } from 'react';

import { ExpiryPermissionsContext } from '@/features/product-expiry/contexts/expiry-permissions-context';
import type { ExpiryPermissionsProviderProps } from '@/features/product-expiry/types/expiry-permissions.types';

/**
 * Gives the batch rows below it what the user can do with the batches (report, approve) and who the
 * user is (to tell their own reports apart), so the pages say it once instead of passing it down
 * through every table, card and row.
 */
export function ExpiryPermissionsProvider({
  canReport,
  canApprove,
  currentUserId = null,
  children,
}: ExpiryPermissionsProviderProps) {
  const value = useMemo(() => ({ canReport, canApprove, currentUserId }), [canReport, canApprove, currentUserId]);

  return <ExpiryPermissionsContext.Provider value={value}>{children}</ExpiryPermissionsContext.Provider>;
}

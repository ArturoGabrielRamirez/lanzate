'use client';

import { useMemo } from 'react';

import { ExpiryPermissionsContext } from '@/features/product-expiry/contexts/expiry-permissions-context';
import type { ExpiryPermissionsProviderProps } from '@/features/product-expiry/types/expiry-permissions.types';

/**
 * Gives the batch rows below it what the user can do with the batches (report, approve), so the
 * pages say it once instead of passing it down through every table, card and row.
 */
export function ExpiryPermissionsProvider({ canReport, canApprove, children }: ExpiryPermissionsProviderProps) {
  const value = useMemo(() => ({ canReport, canApprove }), [canReport, canApprove]);

  return <ExpiryPermissionsContext.Provider value={value}>{children}</ExpiryPermissionsContext.Provider>;
}

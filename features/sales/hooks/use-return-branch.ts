'use client';

import { useEffect, useState } from 'react';

import { getRefundReturnBranchOptionsAction } from '@/features/sales/actions/get-refund-return-branch-options.action';
import type { ReturnBranchState } from '@/features/sales/types/order-detail.types';
import type { RefundReturnBranchOptions } from '@/features/sales/types/order-management.types';

/** Loads, when the dialog opens, whether this refund has to ask for the return branch. */
export function useReturnBranch(orderId: string, open: boolean): ReturnBranchState {
  const [options, setOptions] = useState<RefundReturnBranchOptions | null>(null);
  const [value, setValue] = useState('');
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    getRefundReturnBranchOptionsAction(orderId).then((result) => {
      if (cancelled || result.hasError || !result.payload) return;
      setOptions(result.payload);
      setValue(result.payload.suggestedBranchId ?? '');
    });
    return () => {
      cancelled = true;
    };
  }, [orderId, open]);
  return { options, value, setValue };
}

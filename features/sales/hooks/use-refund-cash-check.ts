'use client';

import { useEffect, useState } from 'react';

import { getRefundCashCheckAction } from '@/features/cash-registers/actions/get-refund-cash-check.action';
import { REFUND_CASH_CHECK_DEBOUNCE_MS } from '@/features/sales/constants/order-detail-cash.constants';
import type { UseRefundCashCheckOptions } from '@/features/sales/types/order-detail.types';

/**
 * Use Refund Cash Check
 *
 * The R4 warning (cash registers §4.10): whether giving back `amount` from the
 * drawer is more than the cash the viewer's open shift is expected to hold.
 * Asks `getRefundCashCheckAction` a moment after the amount stops changing;
 * the answer is only a boolean (never the expected, for the blind close). The
 * server never blocks on it, so a failed check just shows no warning.
 */
export function useRefundCashCheck({ orderId, amount, enabled, source }: UseRefundCashCheckOptions): boolean {
  const [exceeds, setExceeds] = useState(false);
  const validAmount = enabled && typeof amount === 'number' && Number.isFinite(amount) && amount > 0 ? amount : null;

  useEffect(() => {
    // Nothing to ask: the hook answers false below whatever the last answer was
    if (validAmount === null) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      getRefundCashCheckAction({ orderId, amount: validAmount, source })
        .then((result) => {
          if (!cancelled) setExceeds(!result.hasError && result.payload ? result.payload.exceedsExpected : false);
        })
        .catch(() => {
          if (!cancelled) setExceeds(false);
        });
    }, REFUND_CASH_CHECK_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [orderId, validAmount, source]);

  return validAmount === null ? false : exceeds;
}

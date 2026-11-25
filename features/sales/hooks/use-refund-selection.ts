'use client';

import { useMemo, useState } from 'react';

import type { OrderRefundLine, RefundSelection } from '@/features/sales/types/order-detail.types';
import { parseRefundSelection } from '@/features/sales/utils/refund-selection';

/** Picked lines, their parsed quantities and whether any of them can go back to stock. */
export function useRefundSelection(lines: OrderRefundLine[]) {
  const [selection, setSelection] = useState<RefundSelection>({});
  const items = useMemo(() => parseRefundSelection(lines, selection), [lines, selection]);
  const canReturnToStock = useMemo(() => {
    const restockable = new Set(lines.filter((line) => line.canReturnToStock).map((line) => line.orderItemId));
    return items.some((item) => restockable.has(item.orderItemId));
  }, [lines, items]);
  return { selection, setSelection, items, canReturnToStock };
}

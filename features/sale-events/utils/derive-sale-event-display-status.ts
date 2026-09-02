/**
 * Derive Sale Event Display Status
 *
 * Pure function that computes the display status of a sale event
 * based on its stored status and date range.
 *
 * Display status is never stored — it is derived at read time.
 * Evaluation order matters and must match the spec:
 * 1. PAUSED (stored status)
 * 2. ARCHIVED (stored status)
 * 3. SCHEDULED (ACTIVE + startAt in future)
 * 4. EXPIRED (ACTIVE + endAt in past)
 * 5. RUNNING (ACTIVE, within window or no endAt)
 */

import type { SaleEventDisplayStatus } from '@/features/sale-events/types';
import { SaleEventStatus } from '@/features/sale-events/types';

export function deriveSaleEventDisplayStatus(event: {
  status: SaleEventStatus;
  startAt: Date | string;
  endAt: Date | string | null;
}): SaleEventDisplayStatus {
  const now = new Date();
  const startAt = new Date(event.startAt);
  const endAt = event.endAt ? new Date(event.endAt) : null;

  if (event.status === SaleEventStatus.PAUSED) {
    return 'PAUSED';
  }

  if (event.status === SaleEventStatus.ARCHIVED) {
    return 'ARCHIVED';
  }

  // ACTIVE status — derive from dates
  if (startAt > now) {
    return 'SCHEDULED';
  }

  if (endAt !== null && endAt < now) {
    return 'EXPIRED';
  }

  // ACTIVE + startAt <= now + (endAt is null OR endAt > now)
  return 'RUNNING';
}

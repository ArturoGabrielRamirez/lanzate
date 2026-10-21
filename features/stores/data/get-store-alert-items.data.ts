import { prisma } from '@/features/core';
import { DEFAULT_EXPIRY_THRESHOLD_DAYS } from '@/features/product-expiry/constants';
import { deriveExpiryStatus } from '@/features/product-expiry/utils/derive-expiry-status';
import type { StoreAlertItem } from '@/features/stores/types/notifications.types';

const ITEMS_PER_ALERT_TYPE = 10;
// Candidate pool for near-expiry/expired classification. Can't pre-filter by
// date in SQL because the effective threshold varies per product
// (expiryAlertDaysOverride) — so we fetch a generous batch of candidates
// ordered by soonest-expiring first and classify each one in JS with the
// same deriveExpiryStatus used by the expiry table, then cap per type below.
const CANDIDATE_BATCH_LIMIT = 200;

/**
 * Individual batch alerts (near-expiry/expired/pending credit), excluding
 * whatever this user already dismissed for that specific (batch, alertType)
 * pair. Capped at ITEMS_PER_ALERT_TYPE per type so the popover never shows
 * an unbounded list — a store with more than that has a bigger operational
 * problem than this badge can surface anyway.
 */
export async function getStoreAlertItemsData(storeId: string, userId: string): Promise<StoreAlertItem[]> {
  const [alertSettings, dismissed, candidateBatches, pendingCreditBatches] = await Promise.all([
    prisma.storeAlertSettings.findUnique({
      where: { storeId },
      select: { expiryAlertDaysThreshold: true },
    }),
    prisma.storeAlertDismissal.findMany({
      where: { userId, storeId },
      select: { batchId: true, alertType: true },
    }),
    prisma.productBatch.findMany({
      where: { storeId, quantity: { gt: 0 } },
      select: {
        id: true,
        batchCode: true,
        quantity: true,
        expiryDate: true,
        product: { select: { name: true, expiryAlertDaysOverride: true } },
      },
      orderBy: { expiryDate: 'asc' },
      take: CANDIDATE_BATCH_LIMIT,
    }),
    prisma.productBatch.findMany({
      where: { storeId, holdStatus: 'PENDING_CREDIT' },
      select: { id: true, batchCode: true, quantity: true, expiryDate: true, product: { select: { name: true } } },
      orderBy: { updatedAt: 'desc' },
      take: ITEMS_PER_ALERT_TYPE,
    }),
  ]);

  // Same resolution order as get-batches-by-store.service.ts /
  // get-batches-by-product.service.ts: per-product override wins, then the
  // store-wide setting, then the shared default.
  const storeThreshold = alertSettings?.expiryAlertDaysThreshold ?? DEFAULT_EXPIRY_THRESHOLD_DAYS;

  const dismissedSet = new Set(dismissed.map((d) => `${d.batchId}:${d.alertType}`));

  const expiredItems: StoreAlertItem[] = [];
  const nearExpiryItems: StoreAlertItem[] = [];

  for (const batch of candidateBatches) {
    const effectiveThreshold = batch.product.expiryAlertDaysOverride ?? storeThreshold;
    const status = deriveExpiryStatus(batch.expiryDate, effectiveThreshold);
    if (status === 'OK') continue;

    const item: StoreAlertItem = {
      id: batch.id,
      alertType: status,
      productName: batch.product.name,
      batchCode: batch.batchCode,
      expiryDate: batch.expiryDate,
      quantity: batch.quantity,
    };
    (status === 'EXPIRED' ? expiredItems : nearExpiryItems).push(item);
  }

  const pendingCreditItems: StoreAlertItem[] = pendingCreditBatches.map((b) => ({
    id: b.id,
    alertType: 'PENDING_CREDIT',
    productName: b.product.name,
    batchCode: b.batchCode,
    expiryDate: b.expiryDate,
    quantity: b.quantity,
  }));

  const items = [
    ...expiredItems.slice(0, ITEMS_PER_ALERT_TYPE),
    ...pendingCreditItems,
    ...nearExpiryItems.slice(0, ITEMS_PER_ALERT_TYPE),
  ];

  return items.filter((item) => !dismissedSet.has(`${item.id}:${item.alertType}`));
}

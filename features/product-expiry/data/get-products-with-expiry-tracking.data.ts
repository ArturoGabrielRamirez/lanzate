import { prisma } from '@/features/core';
import { DEFAULT_EXPIRY_THRESHOLD_DAYS } from '@/features/product-expiry/constants';
import type { ExpiryStatus, TrackedProductRow } from '@/features/product-expiry/types';
import { deriveExpiryStatus } from '@/features/product-expiry/utils';

const STATUS_ORDER: Record<ExpiryStatus, number> = {
  EXPIRED: 2,
  NEAR_EXPIRY: 1,
  OK: 0,
};

function worstOf(a: ExpiryStatus, b: ExpiryStatus): ExpiryStatus {
  return STATUS_ORDER[a] >= STATUS_ORDER[b] ? a : b;
}

export async function getProductsWithExpiryTrackingData(
  storeId: string,
): Promise<TrackedProductRow[]> {
  const products = await prisma.product.findMany({
    where: { storeId, tracksExpiry: true },
    select: {
      id: true,
      name: true,
      expiryAlertDaysOverride: true,
      variants: { select: { id: true }, take: 1, orderBy: { createdAt: 'asc' } },
      productBatches: {
        where: { quantity: { gt: 0 } },
        include: {
          product: {
            include: {
              variants: { select: { id: true, price: true, cost: true } },
            },
          },
          variant: true,
          branch: true,
          adjustments: {
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: { expiryDate: 'asc' },
      },
    },
    orderBy: { name: 'asc' },
  });

  return products.map((product) => {
    const thresholdDays =
      product.expiryAlertDaysOverride ?? DEFAULT_EXPIRY_THRESHOLD_DAYS;

    const batches = product.productBatches.map((batch) => {
      const expiryStatus = deriveExpiryStatus(batch.expiryDate, thresholdDays);
      // Serialize Prisma Decimal fields to plain numbers so they cross the RSC → Client boundary
      return {
        ...batch,
        expiryStatus,
        branchName: batch.branch.name,
        product: {
          ...batch.product,
          variants: batch.product.variants.map((v) => ({
            id: v.id,
            price: Number(v.price),
            cost: v.cost !== null ? Number(v.cost) : null,
          })),
        },
        variant: batch.variant
          ? {
              ...batch.variant,
              price: Number(batch.variant.price),
              promotionalPrice: batch.variant.promotionalPrice !== null ? Number(batch.variant.promotionalPrice) : null,
              cost: batch.variant.cost !== null ? Number(batch.variant.cost) : null,
            }
          : null,
        adjustments: batch.adjustments.map((a) => ({
          ...a,
          costAmount: a.costAmount !== null ? Number(a.costAmount) : null,
        })),
      } as unknown as TrackedBatchSubRow;
    });

    const worstStatus = batches.reduce<ExpiryStatus>(
      (acc, b) => worstOf(acc, b.expiryStatus),
      'OK',
    );

    return {
      id: product.id,
      name: product.name,
      defaultVariantId: product.variants[0]?.id ?? null,
      activeBatchCount: batches.length,
      worstStatus,
      batches,
      expiryAlertDaysOverride: product.expiryAlertDaysOverride,
    };
  });
}

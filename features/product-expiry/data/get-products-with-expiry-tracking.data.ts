import { prisma } from '@/features/core';
import { DEFAULT_EXPIRY_THRESHOLD_DAYS } from '@/features/product-expiry/constants';
import { getStockLotGapsData } from '@/features/product-expiry/data/get-stock-lot-gaps.data';
import type { ExpiryStatus, TrackedBatchSubRow, TrackedProductRow } from '@/features/product-expiry/types';
import { deriveExpiryStatus, worstOf } from '@/features/product-expiry/utils';
import { getVariantDisplayLabel } from '@/features/product-expiry/utils/get-variant-display-label';

export async function getProductsWithExpiryTrackingData(
  storeId: string,
): Promise<TrackedProductRow[]> {
  const products = await prisma.product.findMany({
    where: { storeId, tracksExpiry: true, deletedAt: null },
    select: {
      id: true,
      name: true,
      // An archived (or draft) product stays listed with a tag: its lots are real units that expire
      // (agent-os/audits/sales-bajo-archived-product-lots.md)
      status: true,
      expiryAlertDaysOverride: true,
      variants: {
        where: { deletedAt: null },
        select: {
          id: true,
          sku: true,
          attributeValues: {
            include: { attributeValue: { include: { attribute: true } } },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
      productBatches: {
        where: { quantity: { gt: 0 } },
        include: {
          product: {
            include: {
              variants: { where: { deletedAt: null }, select: { id: true, price: true, cost: true } },
            },
          },
          variant: {
            include: {
              attributeValues: { include: { attributeValue: { include: { attribute: true } } } },
            },
          },
          branch: true,
          adjustments: {
            orderBy: { createdAt: 'desc' },
            // Who rejected or withdrew it, for the read-only view (bloque 4)
            include: { rejectedBy: { select: { displayName: true, username: true } } },
          },
        },
        orderBy: { expiryDate: 'asc' },
      },
    },
    orderBy: { name: 'asc' },
  });

  // Where stock and lots don't match (bloque 2), for every tracked product at once
  const gaps = await getStockLotGapsData({ productIds: products.map((product) => product.id) });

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
              attributeValues: batch.variant.attributeValues.map((av) => ({
                value: av.attributeValue.value,
                attribute: { name: av.attributeValue.attribute.name },
              })),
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
      status: product.status,
      variants: product.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        attributeValues: v.attributeValues.map((av) => ({
          value: av.attributeValue.value,
          attribute: { name: av.attributeValue.attribute.name },
        })),
      })),
      activeBatchCount: batches.length,
      worstStatus,
      batches,
      expiryAlertDaysOverride: product.expiryAlertDaysOverride,
      stockGaps: gaps
        .filter((gap) => gap.productId === product.id)
        .map((gap) => {
          const variant = product.variants.find((v) => v.id === gap.variantId);
          const variantLabel =
            product.variants.length > 1 && variant
              ? getVariantDisplayLabel({
                  sku: variant.sku,
                  attributeValues: variant.attributeValues.map((av) => ({
                    value: av.attributeValue.value,
                    attribute: { name: av.attributeValue.attribute.name },
                  })),
                })
              : null;
          return { ...gap, variantLabel };
        }),
    };
  });
}

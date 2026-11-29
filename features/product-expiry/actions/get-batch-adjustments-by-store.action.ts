'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { normalizePageSize } from '@/features/global/utils/normalize-page-size';
import { EXPIRY_REPORTS_SORTS, RECENT_REPORTS_COUNT } from '@/features/product-expiry/constants/defaults';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getBatchAdjustmentsByStoreService } from '@/features/product-expiry/services/get-batch-adjustments-by-store.service';
import type { BatchAdjustmentStatus, BatchAdjustmentType, ExpiryReportsSort } from '@/features/product-expiry/types';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

export async function getBatchAdjustmentsByStoreAction(
  subdomain: string,
  searchParams?: Record<string, string | string[] | undefined>,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
    }

    // Same gate as /products/expiry/(list)/page.tsx — anyone who can see the expiry
    // page at all (manage stock or approve adjustments) can view reports;
    // the approve action itself (approve-batch-adjustment.action.ts) is the
    // one that further restricts to can_approve_batch_adjustments.
    if (
      !accessContext.isOwner &&
      !accessContext.permissions.can_manage_stock &&
      !accessContext.permissions.can_approve_batch_adjustments
    ) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
    }

    const status = (searchParams?.status as string) || undefined;
    const type = (searchParams?.type as string) || undefined;
    const branchId = (searchParams?.branchId as string) || undefined;
    const batchId = (searchParams?.batchId as string) || undefined;
    const search = (searchParams?.search as string) || undefined;
    const rawSort = searchParams?.sort as string | undefined;
    // An unknown value in the URL falls back to the default order instead of failing
    const sort = EXPIRY_REPORTS_SORTS.find((value) => value === rawSort) as ExpiryReportsSort | undefined;
    const page = parseInt((searchParams?.page as string) || '1', 10);
    const pageSize = parseInt((searchParams?.pageSize as string) || '', 10);

    const result = await getBatchAdjustmentsByStoreService({
      storeId: accessContext.store.id,
      filters: {
        status: status as BatchAdjustmentStatus | undefined,
        type: type as BatchAdjustmentType | undefined,
        branchId,
        batchId,
        search,
        sort,
        page: isNaN(page) ? 1 : page,
        // The footer options, plus the size the recent-reports dialog asks for; anything else is 10
        pageSize: isNaN(pageSize) ? undefined : normalizePageSize(pageSize, [RECENT_REPORTS_COUNT]),
      },
    });

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.ADJUSTMENTS_FETCHED, {
      ...result,
      // Called directly from a client component (recent-reports-dialog.tsx) —
      // Decimal fields (price/cost) must be converted to plain numbers before
      // crossing that boundary (Next.js server action serialization rejects
      // class instances); Date fields don't need it (natively supported),
      // but costAmount/createdAt/approvedAt are still converted at the top
      // level for consistency with report-batch-for-review.action.ts.
      adjustments: result.adjustments.map((adjustment) => ({
        ...adjustment,
        costAmount: adjustment.costAmount?.toNumber() ?? null,
        createdAt: adjustment.createdAt.toISOString(),
        approvedAt: adjustment.approvedAt?.toISOString() ?? null,
        rejectedAt: adjustment.rejectedAt?.toISOString() ?? null,
        batch: {
          ...adjustment.batch,
          variant: adjustment.batch.variant
            ? {
                ...adjustment.batch.variant,
                price: adjustment.batch.variant.price.toNumber(),
                cost: adjustment.batch.variant.cost?.toNumber() ?? null,
                promotionalPrice: adjustment.batch.variant.promotionalPrice?.toNumber() ?? null,
              }
            : null,
          product: {
            ...adjustment.batch.product,
            variants: adjustment.batch.product.variants.map((v) => ({
              ...v,
              price: v.price.toNumber(),
              cost: v.cost?.toNumber() ?? null,
            })),
          },
        },
      })),
    });
  });
}

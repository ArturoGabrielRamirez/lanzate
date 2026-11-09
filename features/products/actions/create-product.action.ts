'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { FirstProductEmail } from '@/features/global/components/email-templates';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { sendEmail } from '@/features/global/services/email.service';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { fireNotification } from '@/features/notifications/utils/fire-notification';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getProductCountByUserId } from '@/features/products/data/get-product-count-by-user-id.data';
import {
  productBasicInfoSchema,
  productMediaSchema,
  productVariantSchema,
} from '@/features/products/schemas';
import { createProductService } from '@/features/products/services';
import { getOpeningStockBranchNameService } from '@/features/products/services/get-opening-stock-branch-name.service';
import type {
  CreateFullProductInput,
  ProductWithAllRelations,
} from '@/features/products/types/product.types';
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Create Product Server Action
 *
 * Creates a new product with all related data (variants, images, attributes, etc.)
 *
 * Flow:
 * 1. Authenticate user via Supabase
 * 2. Fetch database user record by Supabase ID
 * 3. Validate input data with Yup schemas (basicInfo, media, variants)
 * 4. Call createProductService (enforces attribute limits per subscription tier)
 * 5. Fire-and-forget: send FirstProductEmail if this is the user's first product
 * 6. Revalidate product list path
 * 7. Return created product
 *
 * @param input - Full product creation input
 * @returns ServerResponse with created product or error
 *
 * @example
 * ```tsx
 * const result = await createProductAction({
 *   basicInfo: { name: 'My Product', slug: 'my-product', price: 9.99 },
 *   storeId: 'store-id'
 * });
 * if (!result.hasError) {
 *   console.log('Created:', result.payload.id);
 * }
 * ```
 */
export async function createProductAction(input: CreateFullProductInput) {
  return actionWrapper<ProductWithAllRelations>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const accessContext = await requireStoreAccessForAction(input.storeId, dbUser.id, 'can_create_products');

    // Freezes new products (owner or employee) while the store owner's
    // account has a pending deletion — same pattern as create-branch.service.ts
    // and create-pos-order.action.ts (docs/account-store-branch-lifecycle.md §7).
    if (await isStoreOwnerPendingDeletionData(input.storeId, dbUser.id)) {
      throw new Error(PRODUCT_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    }

    await productBasicInfoSchema.validate(input.basicInfo, { abortEarly: false });

    if (input.images && input.images.length > 0) {
      await productMediaSchema.validate({ images: input.images }, { abortEarly: false });
    }

    if (input.variants && input.variants.length > 0) {
      for (const variant of input.variants) {
        await productVariantSchema.validate(variant, { abortEarly: false });
      }
    }

    const product = await createProductService(input, accessContext.store.ownerId);

    fireLog({
      userId: dbUser.id,
      storeId: product.storeId,
      action: ACTIVITY_ACTIONS.PRODUCT_CREATED,
      entityType: ENTITY_TYPES.PRODUCT,
      entityId: product.id,
    });

    fireNotification({
      storeId: product.storeId,
      type: 'PRODUCT_CREATED',
      payload: { productId: product.id, productName: product.name },
      excludeUserId: dbUser.id,
    });

    // Fire-and-forget: send first-product milestone email if applicable
    // The entire check+send is wrapped so any failure (count query or email) is silently logged
    try {
      const productCount = await getProductCountByUserId(dbUser.id);
      if (productCount === 1) {
        sendEmail({
          to: dbUser.email,
          subject: '¡Creaste tu primer producto!',
          react: FirstProductEmail({ email: dbUser.email, productName: product.name }),
        }).catch((e) => console.error('[createProductAction] First product email error:', e));
      }
    } catch (e) {
      console.error('[createProductAction] First product email error:', e);
    }

    revalidatePath('/[locale]/dashboard/[storeSlug]/products');
    // Products and Vencimientos: the initial lotes are created with the product (A9)
    revalidatePath('/[locale]/(private)/stores/[subdomain]/products', 'layout');
    await revalidateStorefront({ storeId: input.storeId });

    // With more than one branch, say which one received the stock: the other one has none, and the
    // detail shows it with the pencil to load it. Only when something was loaded (no stock, nothing to tell)
    const loadedStock = !input.basicInfo.tracksExpiry && (input.variants ?? []).some((v) => (v.initialStock ?? 0) > 0);
    const stockBranchName = loadedStock ? await getOpeningStockBranchNameService(product.id, input.storeId) : null;

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.CREATE, product, stockBranchName ? { branch: stockBranchName } : undefined);
  });
}

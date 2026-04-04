'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { fireLog } from '@/features/global/utils/fire-log';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { reviewSchema, type ReviewInput } from '@/features/products/schemas/product.schema';
import { createReviewService } from '@/features/products/services/create-review.service';

import type { ProductReview } from '@prisma/client';

/**
 * Create Review Server Action
 *
 * Creates a product review for an authenticated user.
 *
 * Flow:
 * 1. Authenticate user via Supabase
 * 2. Validate input with reviewSchema
 * 3. Call createReviewService to persist the review
 * 4. Revalidate product page
 * 5. Return the created review
 *
 * @param input - Review input (productId, orderItemId, rating, title, body?)
 * @returns ServerResponse with created review or error
 *
 * @example
 * ```tsx
 * const result = await createReviewAction({
 *   productId: 'prod-1',
 *   orderItemId: 'item-1',
 *   rating: 5,
 *   title: 'Great product!'
 * });
 * if (!result.hasError) {
 *   console.log('Review created:', result.payload.id);
 * }
 * ```
 */
export async function createReviewAction(input: ReviewInput) {
  return actionWrapper<ProductReview>(async () => {
    const { authUser, dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await reviewSchema.validate(input, { abortEarly: false });

    const result = await createReviewService(input, authUser.id);

    fireLog({
      userId: dbUser.id,
      action: ACTIVITY_ACTIONS.REVIEW_CREATED,
      entityType: ENTITY_TYPES.REVIEW,
      entityId: result.id,
    });

    revalidatePath('/[locale]/products/[slug]');

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.REVIEW_CREATED, result);
  });
}

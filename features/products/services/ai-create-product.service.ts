/**
 * AI Create Product Service
 *
 * Validates the text description and delegates to the data layer
 * to generate structured product data via AI.
 */

import { AccountType } from '@prisma/client';

import { MAX_DESCRIPTION_LENGTH, MIN_DESCRIPTION_LENGTH } from '@/features/products/constants/ai-create-product';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { aiCreateProductData } from '@/features/products/data/ai-create-product.data';
import type { AiCreateProductInput } from '@/features/products/types/ai-create-product.types';
import type { ScanProductResult } from '@/features/products/types/scan-product.types';
import { getUserSubscriptionData } from '@/features/subscriptions/data';
import { chargeAiUsage } from '@/features/subscriptions/services/charge-ai-usage.service';
import { assertAiQuotaOrThrow } from '@/features/subscriptions/services/check-ai-quota.service';

export async function aiCreateProductService(
  input: AiCreateProductInput,
  userId: string
): Promise<ScanProductResult> {
  const { description } = input;

  if (description.length < MIN_DESCRIPTION_LENGTH) {
    throw new Error(PRODUCT_ERROR_MESSAGES.AI_DESCRIPTION_TOO_SHORT);
  }

  if (description.length > MAX_DESCRIPTION_LENGTH) {
    throw new Error(PRODUCT_ERROR_MESSAGES.AI_DESCRIPTION_TOO_LONG);
  }

  const subscription = await getUserSubscriptionData(userId);
  const accountType = subscription?.accountType ?? AccountType.FREE;

  await assertAiQuotaOrThrow({ userId, accountType });

  const result = await aiCreateProductData(description);
  const tokens = Math.max(0, result.usage?.totalTokens ?? 0);

  await chargeAiUsage({ userId, tokens });

  return result.output;
}

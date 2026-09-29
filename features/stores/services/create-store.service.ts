/**
 * Create Store Service
 *
 * Business logic for creating a new store with account-type-based limits.
 * - Retrieves user's subscription to determine account type
 * - Enforces store creation limits using centralized ACCOUNT_LIMITS config
 * - Transforms subdomain to lowercase
 * - Creates store record if limit not reached
 *
 * @param input - Store creation input (name, description, subdomain)
 * @param userId - The ID of the user creating the store
 * @returns The created store record
 * @throws Error if store limit reached for account type
 *
 * @example
 * const store = await createStoreService({
 *   name: 'My Store',
 *   description: 'A great store',
 *   subdomain: 'my-store'
 * }, 'user-id-123');
 */
import { AccountType } from '@prisma/client';

import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { createStoreData, countUserStoresData, createBranchData } from '@/features/stores/data';
import type { CreateStoreMultiStepInput } from '@/features/stores/schemas/schemaFactory';
import type { OpeningHours } from '@/features/stores/types/branch';
import { hasReachedStoreLimit } from '@/features/subscriptions/config';
import { getUserSubscriptionData } from '@/features/subscriptions/data';
import { prisma } from '@/lib/prisma';

import type { Store } from '@prisma/client';

export async function createStoreService(
  input: CreateStoreMultiStepInput,
  userId: string
): Promise<Store> {
  // Get user's subscription to determine account type
  const subscription = await getUserSubscriptionData(userId);

  // Default to FREE if no subscription
  const accountType = subscription?.accountType ?? AccountType.FREE;

  // Count user's current stores
  const currentStoreCount = await countUserStoresData(userId);

  // Check store limits using centralized config
  if (hasReachedStoreLimit(accountType, currentStoreCount)) {
    const errorKey =
      accountType === AccountType.FREE
        ? STORE_ERROR_MESSAGES.LIMIT_REACHED_FREE
        : STORE_ERROR_MESSAGES.LIMIT_REACHED_PRO;
    throw new Error(errorKey);
  }

  // Transform subdomain to lowercase and split input
  // logoUrl, coverImage and storefrontEnabled belong to Store, not Branch — extract them explicitly
  const { name, description, subdomain, logoUrl, coverImage, storefrontEnabled, ...branchDetails } = input;

  const transformedStoreInput = {
    name,
    description,
    subdomain: subdomain.toLowerCase(),
    logoUrl: logoUrl ?? undefined,
    coverImage: coverImage ?? undefined,
    storefrontEnabled: storefrontEnabled ?? true,
  };

  // Create the store and its main branch in a transaction
  const store = await prisma.$transaction(async (tx) => {
    // 1. Create the store
    const newStore = await createStoreData(transformedStoreInput, userId, tx);

    // 2. Create the initial main branch
    // Logic from Task 2.6: Call createBranchData with isMain: true using initial store data
    await createBranchData(
      {
        ...branchDetails,
        openingHours: branchDetails.openingHours as OpeningHours | undefined,
        name: newStore.name,
        storeId: newStore.id,
        isMain: true,
        // Fall back to delivery+pickup enabled (better onboarding default than
        // the DB default of supportsDelivery=false) only when the wizard didn't
        // collect a real value — never clobber actual user input.
        supportsDelivery: branchDetails.supportsDelivery ?? true,
        supportsPickup: branchDetails.supportsPickup ?? true,
        deliveryFlatRate: branchDetails.deliveryFlatRate ?? null,
        deliveryFreeAbove: branchDetails.deliveryFreeAbove ?? null,
      },
      tx
    );

    return newStore;
  });

  return store;
}

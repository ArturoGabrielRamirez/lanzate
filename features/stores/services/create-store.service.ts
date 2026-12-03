/**
 * Create Store Service
 *
 * Business logic for creating a new store with account-type-based limits.
 * - Retrieves user's subscription to determine account type
 * - Enforces store creation limits using centralized ACCOUNT_LIMITS config
 * - Transforms subdomain to lowercase
 * - Creates store record if limit not reached
 *
 * The limit check and the insert run inside the SAME transaction, behind a
 * row lock on the owning `users` row (`SELECT ... FOR UPDATE`) — same
 * pattern already used for inventory counts (see computeAvailableQuantity
 * in get-available-quantity.data.ts). Without the lock, two concurrent
 * requests could both read "under the limit" before either insert commits,
 * and both succeed — letting a user end up with one more store than their
 * plan allows. The lock serializes concurrent creates for the same user:
 * the second one re-reads the count only after the first has committed,
 * so it sees the up-to-date number and correctly rejects if the limit was
 * just reached.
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
import { AccountType, Prisma } from '@prisma/client';

import { DEFAULT_MAIN_REGISTER_NAME } from '@/features/cash-registers/constants/cash-registers.constants';
import { createCashRegisterData } from '@/features/cash-registers/data/create-cash-register.data';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { createStoreData, countUserStoresData, createBranchData } from '@/features/stores/data';
import type { CreateStoreMultiStepInput } from '@/features/stores/schemas/schemaFactory';
import type { OpeningHours } from '@/features/stores/types/branch';
import { isReservedSubdomain } from '@/features/subdomain/constants';
import { hasReachedStoreLimit } from '@/features/subscriptions/config';
import { prisma } from '@/lib/prisma';

import type { Store } from '@prisma/client';

export async function createStoreService(
  input: CreateStoreMultiStepInput,
  userId: string
): Promise<Store> {
  // Transform subdomain to lowercase and split input
  // logoUrl, coverImage, storefrontEnabled and taxRate belong to Store, not Branch — extract them explicitly
  const { name, description, subdomain, logoUrl, coverImage, storefrontEnabled, taxRate, ...branchDetails } = input;

  // Hard backstop behind the Yup check (createStoreSchema/createStoreMultiStepSchema)
  // — this is the one real `Store` insert in the codebase today, so this is
  // where a future caller that skips those schemas would otherwise slip a
  // reserved word through undetected (docs/store-create.md).
  if (isReservedSubdomain(subdomain.toLowerCase())) {
    throw new Error(STORE_ERROR_MESSAGES.SUBDOMAIN_RESERVED);
  }

  const transformedStoreInput = {
    name,
    description,
    subdomain: subdomain.toLowerCase(),
    logoUrl: logoUrl ?? undefined,
    coverImage: coverImage ?? undefined,
    storefrontEnabled: storefrontEnabled ?? true,
    // Wizard sends null when the owner leaves tax disabled — same convention as MinimumsTaxesCard.
    taxRate: taxRate ?? 0,
  };

  const store = await prisma.$transaction(async (tx) => {
    // Lock the owning user row so a concurrent createStoreService call for
    // the same user waits here instead of racing the count below.
    await tx.$executeRaw(Prisma.sql`SELECT 1 FROM "users" WHERE "id" = ${userId} FOR UPDATE`);

    // Get user's subscription to determine account type (tx-scoped read,
    // after the lock, so this reflects anything a just-finished concurrent
    // request may have changed).
    const subscription = await tx.subscription.findUnique({ where: { userId } });
    const accountType = subscription?.accountType ?? AccountType.FREE;

    // Count user's current stores — same tx, same consistent snapshot.
    const currentStoreCount = await countUserStoresData(userId, tx);

    if (hasReachedStoreLimit(accountType, currentStoreCount)) {
      const errorKey =
        accountType === AccountType.FREE
          ? STORE_ERROR_MESSAGES.LIMIT_REACHED_FREE
          : accountType === AccountType.PRO
            ? STORE_ERROR_MESSAGES.LIMIT_REACHED_PRO
            : STORE_ERROR_MESSAGES.LIMIT_REACHED_EXCEEDED;
      throw new Error(errorKey);
    }

    // 1. Create the store
    const newStore = await createStoreData(transformedStoreInput, userId, tx);

    // 2. Create the initial main branch
    // Logic from Task 2.6: Call createBranchData with isMain: true using initial store data
    const mainBranch = await createBranchData(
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

    // 3. Its "Caja principal" (cash registers spec §4.2): created for every
    // store, with or without the cash registers flag — nothing shows it until
    // the store uses registers. Store and branch are new in this transaction,
    // so no other session sees them and no lock is needed.
    await createCashRegisterData(tx, {
      storeId: newStore.id,
      branchId: mainBranch.id,
      name: DEFAULT_MAIN_REGISTER_NAME,
    });

    return newStore;
  });

  return store;
}

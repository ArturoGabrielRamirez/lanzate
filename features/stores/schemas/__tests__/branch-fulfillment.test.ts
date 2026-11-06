/**
 * A branch offers at least pickup or delivery (sales-full-audit-2026-10-28.md, M25)
 *
 * branchFulfillmentSchema feeds the branch wizard step, createBranchSchema
 * (create and, as .partial(), update) and createStoreMultiStepSchema.
 */
import { describe, expect, it } from 'vitest';

import { BRANCH_VALIDATION_KEYS, branchFulfillmentSchema } from '@/features/stores/schemas/branch.schema';
import { createBranchSchema, createStoreMultiStepSchema } from '@/features/stores/schemas/schemaFactory';

async function errorOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

describe('branchFulfillmentSchema', () => {
  it('rejects a branch with neither pickup nor delivery', async () => {
    expect(await errorOf(branchFulfillmentSchema.validate({ supportsPickup: false, supportsDelivery: false }))).toBe(
      BRANCH_VALIDATION_KEYS.FULFILLMENT_REQUIRED,
    );
  });

  it('accepts pickup only, delivery only, or both', async () => {
    expect(await errorOf(branchFulfillmentSchema.validate({ supportsPickup: true, supportsDelivery: false }))).toBeNull();
    expect(await errorOf(branchFulfillmentSchema.validate({ supportsPickup: false, supportsDelivery: true }))).toBeNull();
    expect(await errorOf(branchFulfillmentSchema.validate({ supportsPickup: true, supportsDelivery: true }))).toBeNull();
  });

  it('the composed create/update/store schemas keep the rule', async () => {
    const none = { name: 'Centro', supportsPickup: false, supportsDelivery: false };
    expect(await errorOf(createBranchSchema().validate(none))).toBe(BRANCH_VALIDATION_KEYS.FULFILLMENT_REQUIRED);
    expect(await errorOf(createBranchSchema().partial().validate({ supportsPickup: false, supportsDelivery: false }))).toBe(
      BRANCH_VALIDATION_KEYS.FULFILLMENT_REQUIRED,
    );
    expect(
      await errorOf(createStoreMultiStepSchema().validate({ name: 'Tienda', subdomain: 'mi-tienda', supportsPickup: false, supportsDelivery: false })),
    ).toBe(BRANCH_VALIDATION_KEYS.FULFILLMENT_REQUIRED);
  });
});

/**
 * Stores Data Layer Types
 *
 * Type definitions for stores data layer functions.
 * Derived from Yup schema InferTypes + Prisma model Pick compositions.
 */

import type {
  CreateBranchInput,
  CreateStoreInput,
} from '@/features/stores/schemas/schemaFactory';

import type { Branch, Store } from '@prisma/client';


/**
 * Input for creating a store record in the database.
 *
 * Extends the Yup-validated form input with optional media URLs
 * that are resolved server-side before the DB write.
 */
export type CreateStoreDataInput = CreateStoreInput &
  Partial<Pick<Store, 'logoUrl' | 'coverImage' | 'storefrontEnabled'>> & {
    /** Plain number, not Prisma's `Decimal` — matches the Prisma input type (and every other taxRate call site), not the output model. */
    taxRate?: number;
  };

/**
 * Input for creating a branch record in the database.
 *
 * Combines the Yup-validated form input (name, phone, email, address,
 * openingHours, isMain) with the server-provided storeId.
 */
export type CreateBranchDataInput = CreateBranchInput & Pick<Branch, 'storeId'>;

/**
 * Input for updating a branch record in the database.
 *
 * All form fields are optional (partial update). storeId is excluded
 * because branch reassignment is not a supported operation.
 */
export type UpdateBranchDataInput = Partial<Omit<CreateBranchDataInput, 'storeId'>>;

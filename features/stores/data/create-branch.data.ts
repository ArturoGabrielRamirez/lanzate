/**
 * Create Branch Data Function
 *
 * Pure database operation to insert a new branch record.
 * Does NOT contain business logic - only database interaction.
 *
 * @param input - Branch creation input (name, phone, email, address, openingHours, isMain, storeId)
 * @returns The created branch record
 *
 * @example
 * const branch = await createBranchData({
 *   name: 'Main Branch',
 *   storeId: 'store-123',
 *   isMain: true
 * });
 */
import type { Branch } from '@/features/stores/types/branch';
import type { CreateBranchDataInput } from '@/features/stores/types/data';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

export async function createBranchData(
    input: CreateBranchDataInput,
    tx?: Prisma.TransactionClient
): Promise<Branch> {
    const client = tx || prisma;
    const branch = await client.branch.create({
        data: input,
    });

    return branch;
}

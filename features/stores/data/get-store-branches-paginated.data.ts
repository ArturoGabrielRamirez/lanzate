/**
 * Get Store Branches Paginated Data Function
 *
 * Paginated query for branch listing with search and sorting support.
 * The original getStoreBranchesData (un-paginated) is kept intact.
 *
 * @param filters - Pagination, search and sort options
 * @returns Paginated branches with metadata
 */
import { BRANCH_DEFAULT_PAGE, BRANCH_DEFAULT_PAGE_SIZE } from '@/features/stores/constants';
import type {
    GetBranchesFilters,
    PaginatedBranches,
} from '@/features/stores/types/branch-listing.types';
import { prisma } from '@/lib/prisma';

import type { Decimal } from '@prisma/client/runtime/library';

export async function getStoreBranchesPaginatedData(
    filters: GetBranchesFilters
): Promise<PaginatedBranches> {
    const {
        storeId,
        page = BRANCH_DEFAULT_PAGE,
        pageSize = BRANCH_DEFAULT_PAGE_SIZE,
        search,
        sortBy = 'createdAt',
        sortOrder = 'desc',
    } = filters;

    const where = {
        storeId,
        deletedAt: null,
        ...(search
            ? {
                  OR: [
                      { name: { contains: search, mode: 'insensitive' as const } },
                      { address: { contains: search, mode: 'insensitive' as const } },
                  ],
              }
            : {}),
    };

    const skip = (page - 1) * pageSize;

    const orderBy =
        sortBy === 'name'
            ? { name: sortOrder }
            : { createdAt: sortOrder };

    const [total, data] = await Promise.all([
        prisma.branch.count({ where }),
        prisma.branch.findMany({
            where,
            orderBy,
            skip,
            take: pageSize,
        }),
    ]);

    return {
        data: data.map((b) => ({
            ...b,
            deliveryFlatRate: b.deliveryFlatRate ? Number(b.deliveryFlatRate as unknown as Decimal) : null,
            deliveryFreeAbove: b.deliveryFreeAbove ? Number(b.deliveryFreeAbove as unknown as Decimal) : null,
        })),
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
}

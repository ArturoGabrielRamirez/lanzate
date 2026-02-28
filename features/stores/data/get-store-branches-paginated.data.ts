/**
 * Get Store Branches Paginated Data Function
 *
 * Paginated query for branch listing with search and sorting support.
 * The original getStoreBranchesData (un-paginated) is kept intact.
 *
 * @param filters - Pagination, search and sort options
 * @returns Paginated branches with metadata
 */
import type {
    GetBranchesFilters,
    PaginatedBranches,
} from '@/features/stores/types/branch-listing.types';
import { prisma } from '@/lib/prisma';

export async function getStoreBranchesPaginatedData(
    filters: GetBranchesFilters
): Promise<PaginatedBranches> {
    const {
        storeId,
        page = 1,
        pageSize = 10,
        search,
        sortBy = 'createdAt',
        sortOrder = 'desc',
    } = filters;

    const where = {
        storeId,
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
        data,
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
}

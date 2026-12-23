import { parseListPagination } from '@/features/global/utils/parse-list-pagination';
import {
  PRODUCT_DEFAULT_PAGE_SIZE,
  PRODUCT_DEFAULT_SORT,
  PRODUCT_STATUSES,
} from '@/features/products/constants';
import { type ProductStatus } from "@/features/products/types";
import type { ParsedProductParams } from "@/features/products/types/product-listing.types";

export type { ParsedProductParams };

/**
 * Parses search parameters for the product listing page.
 */
export function parseProductQueryParams(searchParams: Record<string, string | string[] | undefined>): ParsedProductParams {
    const search = typeof searchParams.search === 'string' ? searchParams.search : '';

    const statusParam = typeof searchParams.status === 'string' ? searchParams.status : '';
    const status = statusParam && (PRODUCT_STATUSES as readonly string[]).includes(statusParam)
        ? (statusParam as ProductStatus)
        : undefined;

    const sortParam = typeof searchParams.sort === 'string' ? searchParams.sort : PRODUCT_DEFAULT_SORT;
    const [sortByPart, sortOrderPart] = sortParam.split('-');

    const sortBy = ['name', 'createdAt', 'updatedAt', 'price', 'stock'].includes(sortByPart)
        ? (sortByPart as 'name' | 'createdAt' | 'updatedAt' | 'price' | 'stock')
        : 'createdAt';

    const sortOrder = sortOrderPart === 'asc' ? 'asc' : 'desc';

    return {
        search,
        status,
        sortBy,
        sortOrder,
        ...parseListPagination(searchParams, PRODUCT_DEFAULT_PAGE_SIZE),
    };
}

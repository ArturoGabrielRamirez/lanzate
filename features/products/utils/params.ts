import { ProductStatus } from "@/features/products/types";

export interface ParsedProductParams {
    search: string;
    status?: ProductStatus;
    sortBy: 'name' | 'createdAt' | 'updatedAt' | 'price' | 'stock';
    sortOrder: 'asc' | 'desc';
    page: number;
    pageSize: number;
}

/**
 * Parses search parameters for the product listing page.
 */
export function parseProductQueryParams(searchParams: Record<string, string | string[] | undefined>): ParsedProductParams {
    const search = typeof searchParams.search === 'string' ? searchParams.search : '';

    const statusParam = typeof searchParams.status === 'string' ? searchParams.status : '';
    const status = statusParam && ['ACTIVE', 'DRAFT', 'ARCHIVED'].includes(statusParam)
        ? (statusParam as ProductStatus)
        : undefined;

    const sortParam = typeof searchParams.sort === 'string' ? searchParams.sort : 'createdAt-desc';
    const [sortByPart, sortOrderPart] = sortParam.split('-');

    const sortBy = ['name', 'createdAt', 'updatedAt', 'price', 'stock'].includes(sortByPart)
        ? (sortByPart as 'name' | 'createdAt' | 'updatedAt' | 'price' | 'stock')
        : 'createdAt';

    const sortOrder = sortOrderPart === 'asc' ? 'asc' : 'desc';

    const page = typeof searchParams.page === 'string' ? parseInt(searchParams.page, 10) : 1;
    const pageSizeParam = typeof searchParams.pageSize === 'string' ? parseInt(searchParams.pageSize, 10) : 10;
    const pageSize = !isNaN(pageSizeParam) && pageSizeParam > 0 ? pageSizeParam : 10;

    return {
        search,
        status,
        sortBy,
        sortOrder,
        page: !isNaN(page) && page > 0 ? page : 1,
        pageSize: !isNaN(pageSize) && pageSize > 0 ? pageSize : 10,
    };
}

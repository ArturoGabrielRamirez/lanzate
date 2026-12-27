import { getProductsAction } from '@/features/products/actions/get-products.action';
import type { LoadedProductsPage } from '@/features/products/types/product-listing.types';
import { parseProductQueryParams } from '@/features/products/utils/params';

/**
 * Loads the page of products the URL asks for (search, status, sort, `page`, `pageSize`, read by
 * `parseProductQueryParams`). A stale `?page=99` (the list got shorter) is clamped to the last page:
 * with products but none on the asked page it reads again at the last one, and the EFFECTIVE page is
 * returned for the footer. With no product at all the page stays as asked and the real empty state
 * shows. `payload` is null when the products cannot be read.
 */
export async function loadProductsPage(
  storeId: string,
  searchParams: Record<string, string | string[] | undefined>,
): Promise<LoadedProductsPage> {
  const { search, status, sortBy, sortOrder, page, pageSize } = parseProductQueryParams(searchParams);
  const filters = { storeId, pageSize, search: search || undefined, status, sortBy, sortOrder };

  const result = await getProductsAction({ ...filters, page });
  if (result.hasError || !result.payload) return { payload: null, page, pageSize };

  const lastPage = Math.max(1, Math.ceil(result.payload.total / pageSize));
  if (result.payload.total === 0 || page <= lastPage) return { payload: result.payload, page, pageSize };

  const clamped = await getProductsAction({ ...filters, page: lastPage });
  if (clamped.hasError || !clamped.payload) return { payload: null, page: lastPage, pageSize };
  return { payload: clamped.payload, page: lastPage, pageSize };
}

import { PAGE_SIZE_OPTIONS } from '@/features/global/constants';

/** Default page number for product listings. */
export const PRODUCT_DEFAULT_PAGE = 1;

/** Default number of products per page. */
export const PRODUCT_DEFAULT_PAGE_SIZE = 10;

/** Available page size options for the product pagination selector. */
export const PRODUCT_PAGE_SIZE_OPTIONS = PAGE_SIZE_OPTIONS.map(Number) as readonly number[];

/** Number of skeleton rows shown while the product list is loading. */
export const PRODUCT_LIST_SKELETON_ROWS = 5;

import type { PaginatedResult } from '@/features/global/types/pagination';

/**
 * Slices a full list to one page. A page beyond the last returns the last;
 * the result's `page` is the effective one.
 */
export function paginate<T>(items: T[], page: number, pageSize: number): PaginatedResult<T> {
  const total = items.length;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const effectivePage = Math.min(Math.max(1, page), lastPage);
  const start = (effectivePage - 1) * pageSize;

  return { items: items.slice(start, start + pageSize), total, page: effectivePage };
}

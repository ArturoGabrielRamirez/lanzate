'use client';

import { parseAsInteger, useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import type { ActivityLogFooterProps } from '@/features/activity-log/types';
import { ListFooter } from '@/features/global/components/list-footer/list-footer';

/**
 * The paginator that closes the history list. The server pages the list, so a page (or page
 * size) change writes the URL with `shallow: false` and the filters stay as they are. The page
 * and the size shown are the ones the server read, not the raw URL, so a `?pageSize=` that is
 * not an option never leaves the selector empty.
 */
export function ActivityLogFooter({ total, page, pageSize }: ActivityLogFooterProps) {
  const [isPending, startTransition] = useTransition();
  const [, setParams] = useQueryStates(
    { page: parseAsInteger.withDefault(1), pageSize: parseAsInteger.withDefault(pageSize) },
    { shallow: false, startTransition },
  );

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function handlePageChange(newPage: number) {
    if (newPage < 1 || newPage > totalPages) return;
    void setParams({ page: newPage });
  }

  function handlePageSizeChange(newSize: string) {
    void setParams({ pageSize: parseInt(newSize, 10), page: 1 });
  }

  return (
    <ListFooter
      currentPage={page}
      pageSize={pageSize}
      totalItems={total}
      onPageChange={handlePageChange}
      onPageSizeChange={handlePageSizeChange}
      isPending={isPending}
    />
  );
}

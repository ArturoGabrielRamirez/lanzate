'use client';

import { parseAsInteger, useQueryStates } from 'nuqs';
import { useTransition } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';

import { ListFooter } from '@/features/global/components/list-footer/list-footer';
import { modalDepth } from '@/features/global/stores/modal-depth';
import { isTypingInInput } from '@/features/global/utils/is-typing-in-input';
import type { SaleEventsFooterProps } from '@/features/sale-events/types/sale-events-list.types';

/**
 * The paginator that closes the campaigns list, and its comma / period shortcuts (previous / next
 * page). The server pages the list, so a page (or page size) change writes the URL with
 * `shallow: false` and the filters stay as they are. The page and the size shown are the ones the
 * server read, not the raw URL, so a `?pageSize=` that is not an option never leaves the selector
 * empty.
 */
export function SaleEventsFooter({ total, page, pageSize }: SaleEventsFooterProps) {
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

  // Code names ('comma'/'period') so the library matches event.code
  useHotkeys('comma', (e) => {
    if (isTypingInInput() || modalDepth.get() > 0 || totalPages <= 1) return;
    e.preventDefault();
    handlePageChange(page - 1);
  }, { enableOnFormTags: true });

  useHotkeys('period', (e) => {
    if (isTypingInInput() || modalDepth.get() > 0 || totalPages <= 1) return;
    e.preventDefault();
    handlePageChange(page + 1);
  }, { enableOnFormTags: true });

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

'use client';

import { useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import { ListFooter } from '@/features/global/components/list-footer/list-footer';
import { EXPIRY_LIST_QUERY_PARSERS, EXPIRY_LIST_URL_KEYS } from '@/features/product-expiry/constants/expiry-list-query.constants';
import type { ExpiryListFooterProps } from '@/features/product-expiry/types/expiry-list.types';

/**
 * The paginator that closes each list of the expiry page. The server pages both lists, so a page
 * (or page size) change writes the URL with `shallow: false`; the filters stay as they are.
 */
export function ExpiryListFooter({ total, page, pageSize }: ExpiryListFooterProps) {
  const [isPending, startTransition] = useTransition();
  const [, setParams] = useQueryStates(EXPIRY_LIST_QUERY_PARSERS, {
    shallow: false,
    urlKeys: EXPIRY_LIST_URL_KEYS,
    startTransition,
  });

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

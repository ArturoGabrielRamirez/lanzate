'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

import { BILLING_DEFAULT_PAGE_SIZE } from '@/features/billing/constants/invoice.constants';
import type { BillingHistoryPaginatorProps } from '@/features/billing/types/components';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';

export function BillingHistoryPaginator({ currentPage, pageSize, totalItems }: BillingHistoryPaginatorProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const totalPages = Math.ceil(totalItems / pageSize);

  function buildUrl(page: number, size: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (page === 1) params.delete('page');
    else params.set('page', page.toString());
    if (size === BILLING_DEFAULT_PAGE_SIZE) params.delete('pageSize');
    else params.set('pageSize', size.toString());
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === ',' && currentPage > 1) router.push(buildUrl(currentPage - 1, pageSize));
      if (e.key === '.' && currentPage < totalPages) router.push(buildUrl(currentPage + 1, pageSize));
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [currentPage, pageSize, totalPages, pathname, searchParams]);

  function handlePageChange(page: number) {
    router.push(buildUrl(page, pageSize));
  }

  function handlePageSizeChange(size: string) {
    router.push(buildUrl(1, parseInt(size, 10)));
  }

  return (
    <ListPagination
      currentPage={currentPage}
      pageSize={pageSize}
      totalItems={totalItems}
      onPageChange={handlePageChange}
      onPageSizeChange={handlePageSizeChange}
    />
  );
}

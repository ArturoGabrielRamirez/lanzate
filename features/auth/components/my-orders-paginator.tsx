'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'

import { MY_ORDERS_DEFAULT_PAGE_SIZE } from '@/features/auth/constants'
import type { MyOrdersPaginatorProps } from '@/features/auth/types/components'
import { ListPagination } from '@/features/global/components/pagination/list-pagination'

export function MyOrdersPaginator({ currentPage, pageSize, totalItems }: MyOrdersPaginatorProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const totalPages = Math.ceil(totalItems / pageSize)

  function buildUrl(page: number, size: number) {
    const params = new URLSearchParams(searchParams.toString())
    params.delete('claimed')
    if (page === 1) params.delete('page')
    else params.set('page', page.toString())
    if (size === MY_ORDERS_DEFAULT_PAGE_SIZE) params.delete('pageSize')
    else params.set('pageSize', size.toString())
    const qs = params.toString()
    return qs ? `${pathname}?${qs}` : pathname
  }

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === ',' && currentPage > 1) router.push(buildUrl(currentPage - 1, pageSize))
      if (e.key === '.' && currentPage < totalPages) router.push(buildUrl(currentPage + 1, pageSize))
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [currentPage, pageSize, totalPages, pathname, searchParams])

  if (totalPages <= 1) return null

  function handlePageChange(page: number) {
    router.push(buildUrl(page, pageSize))
  }

  function handlePageSizeChange(size: string) {
    router.push(buildUrl(1, parseInt(size, 10)))
  }

  return (
    <div className="pt-2">
      <ListPagination
        currentPage={currentPage}
        pageSize={pageSize}
        totalItems={totalItems}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
      />
    </div>
  )
}

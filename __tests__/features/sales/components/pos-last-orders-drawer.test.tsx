/**
 * PosLastOrdersDrawer Tests
 *
 * Verifies loading state, empty state, order row rendering, and refresh.
 * Hook is mocked — no real DB or network.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test'
import React from 'react'

mock.module('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

mock.module('@/features/global/hooks/use-mobile', () => ({
  useIsMobile: () => false,
}))

// Avoid Radix UI DOM APIs (NodeFilter, TreeWalker) that happy-dom doesn't implement
mock.module('@/features/shadcn/components/ui/sheet', () => ({
  Sheet: ({ children, open }: { children: React.ReactNode; open?: boolean }) => open ? <div>{children}</div> : null,
  SheetContent: ({ children }: { children: React.ReactNode }) => <div data-testid="sheet-content">{children}</div>,
  SheetHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SheetTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  SheetDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  SheetTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SheetClose: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

mock.module('@/features/shadcn/components/ui/drawer', () => ({
  Drawer: ({ children, open }: { children: React.ReactNode; open?: boolean }) => open ? <div>{children}</div> : null,
  DrawerContent: ({ children }: { children: React.ReactNode }) => <div data-testid="drawer-content">{children}</div>,
  DrawerHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DrawerTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  DrawerDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  DrawerTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DrawerClose: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

let mockHookResult = {
  orders: [] as Array<{
    id: string; saleNumber: number; total: number; currency: string;
    lifecycleStatus: string; paymentStatus: string; paymentMethods: string[]; createdAt: string;
  }>,
  isPending: false,
  refresh: mock(),
}

mock.module('@/features/sales/hooks/use-pos-last-orders-drawer', () => ({
  usePosLastOrdersDrawer: () => mockHookResult,
}))

// Minimal stubs for badge components to avoid deep import chains
mock.module('@/features/sales/components/pos-last-orders', () => ({
  OrderRowSkeleton: () => <div data-testid="skeleton-row" />,
  LifecycleBadge: ({ status }: { status: string }) => <span>{status}</span>,
  PaymentBadge: ({ status }: { status: string }) => <span>{status}</span>,
}))

mock.module('@/features/global/utils/format-currency', () => ({
  formatCurrency: (amount: number) => `$${amount}`,
}))

mock.module('@/features/global/components/button/button', () => ({
  Button: ({ children, onClick, tooltip }: { children: React.ReactNode; onClick?: () => void; tooltip?: string }) => (
    <button onClick={onClick} title={tooltip}>{children}</button>
  ),
}))

import { act, render } from '@/__tests__/helpers/render-with-intl'
import { PosLastOrdersDrawer } from '@/features/sales/components/pos-last-orders-drawer'

const TODAY = new Date().toISOString()

beforeEach(() => {
  const refresh = mock()
  mockHookResult = { orders: [], isPending: false, refresh }
})

describe('PosLastOrdersDrawer', () => {
  it('renders skeleton rows while isPending is true', () => {
    mockHookResult = { orders: [], isPending: true, refresh: mock() }
    const { container } = render(
      <PosLastOrdersDrawer storeId="store-1" subdomain="test-store" open={true} onClose={mock()} />
    )
    // The pending payments section above the list has its own skeleton rows with the same test id,
    // so count only the ones inside the orders list
    const ordersList = container.querySelector('.overflow-y-auto')
    const skeletons = ordersList?.querySelectorAll('[data-testid="skeleton-row"]')
    expect(skeletons?.length).toBe(5)
  })

  it('renders empty state when orders list is empty', () => {
    mockHookResult = { orders: [], isPending: false, refresh: mock() }
    const { container } = render(
      <PosLastOrdersDrawer storeId="store-1" subdomain="test-store" open={true} onClose={mock()} />
    )
    expect(container.textContent).toContain('empty')
  })

  it('renders order row with sale number, total, and badges when orders are present', () => {
    mockHookResult = {
      orders: [{
        id: 'o-1', saleNumber: 42, total: 1500, currency: 'ARS',
        lifecycleStatus: 'OPEN', paymentStatus: 'PAID',
        paymentMethods: ['CASH'], createdAt: TODAY,
      }],
      isPending: false,
      refresh: mock(),
    }
    const { container } = render(
      <PosLastOrdersDrawer storeId="store-1" subdomain="test-store" open={true} onClose={mock()} />
    )
    expect(container.textContent).toContain('#0042')
    expect(container.textContent).toContain('$1500')
    expect(container.textContent).toContain('OPEN')
    expect(container.textContent).toContain('PAID')
  })

  it('refresh button calls refresh from the hook', () => {
    const refresh = mock()
    mockHookResult = { orders: [], isPending: false, refresh }
    const { container } = render(
      <PosLastOrdersDrawer storeId="store-1" subdomain="test-store" open={true} onClose={mock()} />
    )
    const refreshBtn = container.querySelector('button[aria-label="refresh"], button[title="refresh"]') as HTMLButtonElement | null
    // click via querySelectorAll — find the refresh button by its sibling context
    const buttons = container.querySelectorAll('button')
    // Refresh button is the first button (before close)
    act(() => { buttons[0]?.click() })
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})

'use client'

/**
 * Orders View Toggle
 *
 * Switch between the store's orders and its withdrawal requests ("Pedidos" /
 * "Arrepentimientos"), shown at the right end of the filter row of both screens. It navigates between the
 * two routes; the tab carries the number of requests still waiting for a first
 * answer so a pending one is noticed without opening it.
 */

import { useTranslations } from 'next-intl'

import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group'
import type { OrdersViewToggleProps } from '@/features/withdrawal-requests/types/withdrawal-admin.types'
import { useRouter } from '@/i18n/navigation'

export function OrdersViewToggle({ subdomain, active, openWithdrawals }: OrdersViewToggleProps) {
  const t = useTranslations('orders.viewToggle')
  const router = useRouter()

  function handleChange(view: 'orders' | 'withdrawals') {
    if (view === active) return
    router.push(view === 'orders' ? `/stores/${subdomain}/orders` : `/stores/${subdomain}/orders/withdrawals`)
  }

  return (
    <ToggleGroup
      size="field"
      fullWidth="mobile"
      aria-label={t('ariaLabel')}
      options={[
        { value: 'orders', label: t('orders') },
        { value: 'withdrawals', label: openWithdrawals > 0 ? t('withdrawalsWithCount', { count: openWithdrawals }) : t('withdrawals') },
      ]}
      value={active}
      onValueChange={handleChange}
    />
  )
}

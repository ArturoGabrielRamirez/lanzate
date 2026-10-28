'use client'

import { WifiOff } from 'lucide-react'
import { useTranslations } from 'next-intl'

/**
 * Offline Sale Icon
 *
 * Small marker next to the sale number in the orders list for sales charged
 * offline that were uploaded with warnings (open the order to see them).
 */
export function OfflineSaleIcon() {
  const t = useTranslations('store.sales.offline')
  return (
    <span title={t('listIconTooltip')} aria-label={t('listIconTooltip')} className="inline-flex text-amber-600 dark:text-amber-400">
      <WifiOff className="size-3.5" />
    </span>
  )
}

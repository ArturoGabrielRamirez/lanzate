'use client'

import { ShoppingCart } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { EmptyState } from '@/features/global/components/empty-state/empty-state'

export function PosEmptyState() {
  const t = useTranslations('store.sales.pos')

  return (
    <EmptyState
      size="compact"
      icon={<ShoppingCart className="h-4 w-4" />}
      title={t('emptyCartTitle')}
      description={t('emptyCartDescription')}
      className="w-full"
    />
  )
}

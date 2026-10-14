'use client'

import { ShoppingCart } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Item } from '@/features/global/components/item/item'

export function PosEmptyState() {
  const t = useTranslations('store.sales.pos')

  return (
    <Item
      rounded={"sm"}
      variant={"muted"}
      layout={"vertical"}
      icon={<ShoppingCart />}
      label={t('emptyCartTitle')}
      description={t('emptyCartDescription')}
      className='border-dashed! border-primary opacity-50 hover:opacity-100 w-full justify-center'
    />
  )
}

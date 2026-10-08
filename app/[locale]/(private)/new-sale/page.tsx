import { getTranslations } from 'next-intl/server'

import { PosPage } from '@/features/sales/components/pos-page'

import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.sales.pos.meta')
  return {
    title: t('title'),
    description: t('description'),
  }
}

export default function NewSalePage() {
  return <PosPage />
}

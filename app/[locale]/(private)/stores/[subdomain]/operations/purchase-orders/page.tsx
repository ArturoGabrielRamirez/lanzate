import { getTranslations } from 'next-intl/server'

import { StoreComingSoon } from "@/features/stores/components/store-coming-soon"

import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const tTitle = await getTranslations('stores.sidebar')
  const t = await getTranslations('profile.comingSoon')

  return {
    title: tTitle('purchaseOrders'),
    description: t('description'),
  }
}

export default async function PurchaseOrdersPage() {
  const t = await getTranslations('stores.sidebar')
  return <StoreComingSoon title={t('purchaseOrders')} />
}

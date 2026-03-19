import { getTranslations } from 'next-intl/server'

import { StoreComingSoon } from "@/features/stores/components/store-coming-soon"

import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const tTitle = await getTranslations('stores.sidebar')
  const t = await getTranslations('profile.comingSoon')

  return {
    title: tTitle('payments'),
    description: t('description'),
  }
}

export default async function StorePaymentsPage() {
  const t = await getTranslations('stores.sidebar')
  return <StoreComingSoon title={t('payments')} />
}

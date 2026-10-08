import { getTranslations } from 'next-intl/server'

import { StoreComingSoon } from "@/features/stores/components/store-coming-soon"

import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const tTitle = await getTranslations('profile.sidebar')
  const t = await getTranslations('profile.comingSoon')
  return {
    title: tTitle('support'),
    description: t('description'),
  }
}

export default async function ProfileSupportPage() {
  const t = await getTranslations('profile.sidebar')
  return <StoreComingSoon title={t('support')} />
}

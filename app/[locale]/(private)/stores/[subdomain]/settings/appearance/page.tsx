import { getTranslations } from 'next-intl/server'

import { StoreComingSoon } from "@/features/stores/components/store-coming-soon"

export default async function StoreAppearancePage() {
  const t = await getTranslations('store.sidebar')
  return <StoreComingSoon title={t('appearance')} />
}

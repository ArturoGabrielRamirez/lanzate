import { getTranslations } from 'next-intl/server'

import { StoreComingSoon } from "@/features/stores/components/store-coming-soon"

export default async function HistoryPage() {
  const t = await getTranslations('stores.sidebar')
  return <StoreComingSoon title={t('history')} />
}

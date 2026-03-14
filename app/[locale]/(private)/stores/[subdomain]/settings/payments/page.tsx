import { getTranslations } from 'next-intl/server'

import { StoreComingSoon } from "@/features/stores/components/store-coming-soon"

export default async function StorePaymentsPage() {
  const t = await getTranslations('stores.sidebar')
  return <StoreComingSoon title={t('payments')} />
}

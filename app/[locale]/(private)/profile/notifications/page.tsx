import { getTranslations } from 'next-intl/server'

import { StoreComingSoon } from "@/features/stores/components/store-coming-soon"

export default async function ProfileNotificationsPage() {
  const t = await getTranslations('profile.sidebar')
  return <StoreComingSoon title={t('notifications')} />
}

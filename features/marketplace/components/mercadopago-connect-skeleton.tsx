'use client'

import { useTranslations } from 'next-intl'

import { SettingsSection } from '@/features/global/components/settings-section'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'

export function MercadoPagoConnectSkeleton() {
  const t = useTranslations('store.settings.payments.mercadopagoConnect')

  return (
    <SettingsSection tag={t('tag')} title={t('title')} description={t('description')}>
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-9 w-40" />
    </SettingsSection>
  )
}

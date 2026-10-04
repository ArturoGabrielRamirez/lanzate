'use client'

import { Link2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'

export function MercadoPagoConnectSkeleton() {
  const t = useTranslations('store.settings.payments.mercadopagoConnect')

  return (
    <BaseCard variant="default" rounded="md" grainy>
      <BaseCardHeader
        title={t('title')}
        description={t('description')}
        icon={
          <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
            <Link2 className="size-4 md:size-5 text-primary" />
          </span>
        }
      />
      <BaseCardContent className="flex flex-col gap-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-9 w-40" />
      </BaseCardContent>
    </BaseCard>
  )
}

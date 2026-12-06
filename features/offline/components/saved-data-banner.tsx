'use client'

import { useLocale, useTranslations } from 'next-intl'

import { ListBanner } from '@/features/global/components/list-banner/list-banner'
import { formatTimeAgo } from '@/features/global/utils/date-formatting'

interface SavedDataBannerProps {
  /** ISO moment the data on screen was saved on the device. */
  savedAt: string
  /** Shows the "Actualizar" action (the caller only passes it when there is a connection). */
  onRefresh?: () => void
}

/**
 * Strip "Datos guardados · actualizado hace X": what the screen shows comes from the copy saved on the device, not
 * from the server. `savedAt` is the oldest of the saved parts in use.
 */
export function SavedDataBanner({ savedAt, onRefresh }: SavedDataBannerProps) {
  const t = useTranslations('offline.saved')
  const locale = useLocale()

  return (
    <ListBanner
      variant="warning"
      title={t('title')}
      message={t('updatedAgo', { ago: formatTimeAgo(savedAt, locale) })}
      action={onRefresh ? { label: t('refresh'), onClick: onRefresh } : undefined}
    />
  )
}

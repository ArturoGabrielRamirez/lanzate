'use client'

import { AlertTriangle } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { Item } from '@/features/global/components/item/item'
import { ListBanner } from '@/features/global/components/list-banner/list-banner'
import { formatTimeAgo } from '@/features/global/utils/date-formatting'

interface SavedDataBannerProps {
  /** ISO moment the data on screen was saved on the device. */
  savedAt: string
  /** Shows the "Actualizar" action (the caller only passes it when there is a connection). */
  onRefresh?: () => void
  /**
   * `data` (default): "Datos guardados" strip of the POS. `copy`: the page on screen is a saved copy of the page
   * ("Estás viendo una copia guardada · actualizado hace X · Solo lectura"), drawn as an `Item` notice.
   */
  variant?: 'data' | 'copy'
  /** With `variant="copy"`: no connection, so the strip also says it is read only. */
  readOnly?: boolean
}

/**
 * Strip "Datos guardados · actualizado hace X": what the screen shows comes from the copy saved on the device, not
 * from the server. `savedAt` is the oldest of the saved parts in use.
 */
export function SavedDataBanner({ savedAt, onRefresh, variant = 'data', readOnly = false }: SavedDataBannerProps) {
  const t = useTranslations('offline.saved')
  const locale = useLocale()
  const updatedAgo = t('updatedAgo', { ago: formatTimeAgo(savedAt, locale) })

  if (variant === 'copy') {
    // With a connection the page is still the old copy: say so and invite to refresh (spec 6.2).
    const description = readOnly ? `${updatedAgo} · ${t('readOnly')}` : `${updatedAgo} · ${t('backOnline')}`

    return (
      <Item
        role="status"
        variant="warning"
        rounded="none"
        padding="md"
        icon={<AlertTriangle />}
        iconRounded="none"
        iconVariant="warning"
        label={t('copyTitle')}
        description={description}
        descriptionClassName="whitespace-normal overflow-visible"
        suffix={
          onRefresh ? (
            <Button variant="outline" size="sm" onClick={onRefresh}>
              {t('refresh')}
            </Button>
          ) : undefined
        }
      />
    )
  }

  return (
    <ListBanner
      variant="warning"
      title={t('title')}
      message={updatedAgo}
      action={onRefresh ? { label: t('refresh'), onClick: onRefresh } : undefined}
    />
  )
}

'use client'

import { useTranslations } from 'next-intl'

import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog'

interface OfflineLogoutDialogProps {
  open: boolean
  /** How many wait in the queue; `null` when it could not be read (the text then says it may have pending work). */
  pendingCount: number | null
  isPending: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export function OfflineLogoutDialog({
  open,
  pendingCount,
  isPending,
  onOpenChange,
  onConfirm,
}: OfflineLogoutDialogProps) {
  const t = useTranslations('offline.logout')

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={pendingCount === null ? t('unknownTitle') : t('pendingTitle')}
      description={pendingCount === null ? t('unknownDescription') : t('pendingDescription', { count: pendingCount })}
      confirmLabel={t('confirm')}
      cancelLabel={t('cancel')}
      variant="destructive"
      confirmAction="confirm"
      isPending={isPending}
      onConfirm={onConfirm}
    />
  )
}

'use client'

import { useTranslations } from 'next-intl'

import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog'

interface OfflineLogoutDialogProps {
  open: boolean
  pendingCount: number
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
      title={t('pendingTitle')}
      description={t('pendingDescription', { count: pendingCount })}
      confirmLabel={t('confirm')}
      cancelLabel={t('cancel')}
      variant="destructive"
      confirmAction="confirm"
      isPending={isPending}
      onConfirm={onConfirm}
    />
  )
}

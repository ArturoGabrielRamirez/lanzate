'use client'

import { Cloud, CloudOff, CloudUpload, CircleCheck, TriangleAlert } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { Button } from '@/features/global/components/button/button'
import { OfflineStatusPanel } from '@/features/offline/components/offline-status-panel'
import { useOfflineStatus } from '@/features/offline/hooks/use-offline-status'
import type { OfflineIndicatorState } from '@/features/offline/utils/derive-offline-status'

const ICONS = {
  idle: Cloud,
  offline: CloudOff,
  pending: CloudUpload,
  synced: CircleCheck,
  rejected: TriangleAlert,
  needsLogin: TriangleAlert,
} as const satisfies Record<OfflineIndicatorState, unknown>

const VARIANTS = {
  idle: 'ghost',
  offline: 'ghost',
  pending: 'warning',
  synced: 'success',
  rejected: 'destructive',
  needsLogin: 'destructive',
} as const satisfies Record<OfflineIndicatorState, string>

/**
 * OfflineStatusIndicator
 *
 * The icon of the private header that says what happened to what was done without connection: resting (nothing
 * pending), offline (grey), pending (amber, with the count), synced (green, for a few seconds), rejected and expired
 * session (red). Opens `OfflineStatusPanel`. Every state has a text (tooltip and accessible name), never only a color.
 */
export function OfflineStatusIndicator() {
  const t = useTranslations('offline.status')
  const status = useOfflineStatus()
  const [open, setOpen] = useState(false)
  // The panel is not mounted until it is first opened (it reads storage when it does)
  const [mounted, setMounted] = useState(false)

  const label = (() => {
    switch (status.state) {
      case 'needsLogin':
        return t('needsLogin', { count: status.pendingCount + status.rejectedCount })
      case 'rejected':
        return t('rejected', { count: status.rejectedCount })
      case 'pending':
        return t('pending', { count: status.pendingCount })
      case 'synced':
        return t('synced', { count: status.syncedCount })
      case 'offline':
        return t('offline')
      default:
        return t('idle')
    }
  })()

  const badge =
    status.state === 'rejected'
      ? status.rejectedCount
      : status.state === 'pending'
        ? status.pendingCount
        : status.state === 'synced'
          ? status.syncedCount
          : undefined
  const Icon = ICONS[status.state]

  return (
    <>
      <Button
        type="button"
        variant={VARIANTS[status.state]}
        size="icon-sm"
        tooltip={label}
        aria-label={label}
        data-state={status.state}
        badge={badge}
        onClick={() => {
          setMounted(true)
          setOpen(true)
        }}
      >
        <Icon />
      </Button>
      {mounted && <OfflineStatusPanel open={open} onClose={() => setOpen(false)} />}
    </>
  )
}

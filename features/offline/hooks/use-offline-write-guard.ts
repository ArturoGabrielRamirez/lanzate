'use client'

import { useTranslations } from 'next-intl'

import { useIsOnline } from '@/features/offline/hooks/use-is-online'

export interface OfflineWriteGuard {
  /** No connection: a button that writes to the server must be disabled. */
  isOffline: boolean
  /** Tooltip for that disabled button ("Necesita conexión"), `undefined` with a connection. */
  tooltip: string | undefined
}

/**
 * For the buttons of the saved home pages that need the server (create a store, edit a branch, close a shift...):
 * `disabled={guard.isOffline}` and `tooltip={guard.tooltip}`.
 */
export function useOfflineWriteGuard(): OfflineWriteGuard {
  const t = useTranslations('offline.saved')
  const isOnline = useIsOnline()

  return { isOffline: !isOnline, tooltip: isOnline ? undefined : t('needsConnection') }
}

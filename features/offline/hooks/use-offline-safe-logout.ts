'use client'

import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'

import type { ServerResponse } from '@/features/global/types'
import { LOGOUT_REQUEST_TIMEOUT_MS } from '@/features/offline/constants/offline.constants'
import { clearOfflineData } from '@/features/offline/services/clear-offline-data'
import { countPendingOfflineLogoutItems } from '@/features/offline/utils/count-pending-offline-logout-items'
import { localSignOut } from '@/features/offline/utils/local-sign-out'
import { planOfflineLogout } from '@/features/offline/utils/plan-offline-logout'

export interface UseOfflineSafeLogoutOptions {
  logoutAction: () => Promise<ServerResponse<unknown>>
  onServerSuccess: () => void
  onLocalSuccess: () => void
  onError?: (message: string) => void
}

export function useOfflineSafeLogout({
  logoutAction,
  onServerSuccess,
  onLocalSuccess,
  onError,
}: UseOfflineSafeLogoutOptions) {
  const t = useTranslations('offline.logout')
  const [open, setOpen] = useState(false)
  // `null` = the queue could not be read (the dialog then says so); a number = how many wait.
  const [pendingCount, setPendingCount] = useState<number | null>(0)
  const [isPending, setIsPending] = useState(false)
  // Stops a second click while the queue is being counted (state would still be stale in the same tick).
  const busy = useRef(false)

  /**
   * The queue can grow while the server answers (another tab selling): `keepQueue: false` is only used when it is
   * counted again right before deleting and is exactly zero (`null` = unreadable counts as "may have pending").
   */
  const resolveKeepQueue = async (keepPendingQueue: boolean): Promise<boolean> => {
    if (keepPendingQueue) return true

    return (await countPendingOfflineLogoutItems()) !== 0
  }

  /** Returns `false` (and reports it) when the tokens could not be removed from this device: nothing else is touched. */
  const finishLocally = async (keepPendingQueue: boolean): Promise<boolean> => {
    try {
      localSignOut()
    } catch (error) {
      console.warn('[offline] local sign-out failed', error)
      onError?.(t('error'))
      setOpen(false)
      return false
    }

    await clearOfflineData({ keepQueue: await resolveKeepQueue(keepPendingQueue) })
    onLocalSuccess()
    return true
  }

  const runLogout = async (keepPendingQueue: boolean) => {
    setIsPending(true)
    let timeout: ReturnType<typeof setTimeout> | null = null

    try {
      if (!navigator.onLine) {
        await finishLocally(keepPendingQueue)
        return
      }

      let settled = false

      try {
        const result = await Promise.race([
          logoutAction(),
          new Promise<never>((_, reject) => {
            timeout = setTimeout(() => reject(new Error('logout timeout')), LOGOUT_REQUEST_TIMEOUT_MS)
          }),
        ])
        settled = true

        if (result.hasError) {
          onError?.(result.message || t('error'))
          setOpen(false)
          return
        }

        await clearOfflineData({ keepQueue: await resolveKeepQueue(keepPendingQueue) })
        setOpen(false)
        onServerSuccess()
      } catch (error) {
        if (!settled) {
          await finishLocally(keepPendingQueue)
        } else {
          // The server already closed the session: do not hide what failed afterwards (clearing, navigation).
          console.warn('[offline] cleanup after sign-out failed', error)
        }
      }
    } finally {
      if (timeout) clearTimeout(timeout)
      setIsPending(false)
    }
  }

  const requestLogout = async () => {
    if (busy.current) return
    busy.current = true
    setIsPending(true)

    try {
      const count = await countPendingOfflineLogoutItems()
      setPendingCount(count)
      const plan = planOfflineLogout({
        pendingCount: count,
        online: navigator.onLine,
      })

      if (plan.kind === 'confirm') {
        setOpen(true)
        return
      }

      await runLogout(plan.keepQueue)
    } finally {
      busy.current = false
      setIsPending(false)
    }
  }

  const confirmLogout = () => {
    if (busy.current) return
    busy.current = true

    void runLogout(true).finally(() => {
      busy.current = false
    })
  }

  const cancelLogout = () => {
    // Esc or an outside click while the sign-out runs must not hide the dialog.
    if (isPending || busy.current) return
    setOpen(false)
  }

  return {
    open,
    pendingCount,
    isPending,
    requestLogout,
    confirmLogout,
    cancelLogout,
  }
}

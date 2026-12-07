'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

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
  const [pendingCount, setPendingCount] = useState(0)
  const [isPending, setIsPending] = useState(false)

  const finishLocally = async (keepPendingQueue: boolean) => {
    localSignOut()
    await clearOfflineData({ keepQueue: keepPendingQueue })
    onLocalSuccess()
  }

  const runLogout = async (keepPendingQueue: boolean) => {
    setIsPending(true)

    if (!navigator.onLine) {
      await finishLocally(keepPendingQueue)
      setIsPending(false)
      return
    }

    let settled = false
    let timeout: ReturnType<typeof setTimeout> | null = null

    try {
      const result = await Promise.race([
        logoutAction(),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error('logout timeout')), LOGOUT_REQUEST_TIMEOUT_MS)
        }),
      ])
      settled = true

      if (result.hasError) {
        const message = result.message || t('error')
        onError?.(message)
        setOpen(false)
        return
      }

      await clearOfflineData({ keepQueue: keepPendingQueue })
      setOpen(false)
      onServerSuccess()
    } catch {
      if (!settled) {
        await finishLocally(keepPendingQueue)
      }
    } finally {
      if (timeout) clearTimeout(timeout)
      setIsPending(false)
    }
  }

  const requestLogout = async () => {
    const count = await countPendingOfflineLogoutItems()
    if (count === null) {
      onError?.(t('error'))
      setOpen(false)
      return
    }

    setPendingCount(count)
    const plan = planOfflineLogout({
      pendingCount: count,
      online: navigator.onLine,
    })

    if (plan.kind === 'local' || plan.kind === 'direct') {
      await runLogout(plan.keepQueue)
      return
    }

    setOpen(true)
  }

  const confirmLogout = () => {
    void runLogout(true)
  }

  const cancelLogout = () => setOpen(false)

  return {
    open,
    pendingCount,
    isPending,
    requestLogout,
    confirmLogout,
    cancelLogout,
  }
}

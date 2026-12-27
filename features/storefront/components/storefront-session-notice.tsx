'use client'

/**
 * StorefrontSessionNotice
 *
 * Shows the notice the store session handoff leaves in `?auth_notice=` when
 * it cannot sign the buyer in to this store (expired link, failure, Supabase
 * unavailable, wait a minute). One `toast.error` per known value; any other
 * value is ignored. Then it removes the parameter from the address (without
 * reloading) and keeps the rest of the query. Paints nothing of its own.
 */

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import { toast } from 'sonner'

import {
  STORE_SESSION_NOTICE_MESSAGE_KEYS,
  STORE_SESSION_NOTICE_PARAM,
} from '@/features/auth/constants/store-session.constants'

export function StorefrontSessionNotice() {
  const t = useTranslations('storefront.sessionNotice')
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const shownRef = useRef<string | null>(null)

  const notice = searchParams.get(STORE_SESSION_NOTICE_PARAM)

  useEffect(() => {
    if (notice === null) {
      shownRef.current = null
      return
    }

    const messageKey = Object.prototype.hasOwnProperty.call(STORE_SESSION_NOTICE_MESSAGE_KEYS, notice)
      ? STORE_SESSION_NOTICE_MESSAGE_KEYS[notice as keyof typeof STORE_SESSION_NOTICE_MESSAGE_KEYS]
      : null

    // Unknown value: ignored, the address stays as it is
    if (!messageKey) return

    // Show it once (the ref also covers React's double effect in development)
    if (shownRef.current !== notice) {
      shownRef.current = notice
      toast.error(t(messageKey))
    }

    // The parameter does not stay in the address
    const rest = new URLSearchParams(searchParams.toString())
    rest.delete(STORE_SESSION_NOTICE_PARAM)
    const query = rest.toString()
    router.replace(query ? `${pathname}?${query}` : pathname)
  }, [notice, pathname, router, searchParams, t])

  return null
}

'use client'

import { useEffect } from 'react'

import { clearOfflineData } from '@/features/offline/services/clear-offline-data'
import { hasSupabaseSessionCookie } from '@/features/offline/utils/has-supabase-session-cookie'

/**
 * OfflineSessionWatcher
 *
 * Safety net for what the device saved (the HTML of the private pages): mounted in `PublicShell` (landing, login),
 * never in the public storefront. On mount, with no Supabase session cookie, it clears the saved pages
 * (`CLEAR_DOCS`). It sends the message unconditionally: it is idempotent, and the page cannot know whether the
 * service worker holds an owner (`GET_STATUS` does not say).
 *
 * Clearing on sign-out depends on this watcher, not on the sign-out paths (those are wired in stage 5): it works
 * because every sign-out ends on a `PublicShell` screen.
 */
export function OfflineSessionWatcher() {
  useEffect(() => {
    if (hasSupabaseSessionCookie(document.cookie)) {
      return
    }

    // Re-checked right before the message is posted: `sendServiceWorkerMessage` may wait for the worker, and a
    // quick sign-in in the meantime must not lose the pages the bootstrap just saved.
    void clearOfflineData({ shouldSend: () => !hasSupabaseSessionCookie(document.cookie) })
  }, [])

  return null
}

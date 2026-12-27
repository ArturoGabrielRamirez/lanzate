'use client'

import { OWNER_SESSION_TIMEOUT_MS } from '@/features/offline/constants/offline.constants'
import { readSessionRecord } from '@/features/offline/data/offline-snapshots.data'
import { readSupabaseAuthCookieUserId } from '@/features/offline/utils/read-supabase-auth-cookie'
import { createClient } from '@/lib/supabase/client'

export interface DecideLocalOwnerIdInput {
  /** `user.id` of the Supabase session, if `getSession` answered with one. */
  sessionUserId: string | null
  /** `getSession` did not answer within `OWNER_SESSION_TIMEOUT_MS`. */
  timedOut: boolean
  /** `getSession` answered with a retryable network error (`AuthRetryableFetchError`). */
  networkError: boolean
  /** `navigator.onLine`. */
  onLine: boolean
  /** `user.id` read from the session cookie, or `null`. */
  cookieUserId: string | null
  /** `ownerId` of the saved `OfflineSessionRecord`, or `null`. */
  recordOwnerId: string | null
}

/**
 * Who is the person using the device (pure part of `resolveLocalOwnerId`, spec 4.7):
 * 1. a valid session: its user;
 * 2. no session and no connection (`onLine` false, or the 3 s limit expired, or a network error: "wifi without a
 *    way out" counts) and a session cookie whose user is the one of the saved record: the record's owner;
 * 3. anything else: `null` (someone who signed out does not inherit the saved identity, and a record left by
 *    another account is not inherited either).
 */
export function decideLocalOwnerId(input: DecideLocalOwnerIdInput): string | null {
  if (input.sessionUserId) {
    return input.sessionUserId
  }

  const withoutConnection = !input.onLine || input.timedOut || input.networkError

  if (withoutConnection && input.cookieUserId && input.recordOwnerId && input.cookieUserId === input.recordOwnerId) {
    return input.recordOwnerId
  }

  return null
}

function isRetryableNetworkError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false
  }

  const { name, status } = error as { name?: unknown; status?: unknown }

  return name === 'AuthRetryableFetchError' || status === 0
}

type SessionAnswer = { kind: 'answer'; userId: string | null; networkError: boolean } | { kind: 'timeout' }

/**
 * Supabase auth user id of the person using this device, read locally (works without connection). Replaces the body
 * of `getQueueOwnerId`. Never throws; `null` when nobody is signed in.
 */
export async function resolveLocalOwnerId(): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | null = null

  try {
    // Offline, with the session cookie of the account the saved session belongs to: no need to ask `getSession`.
    // With an expired token it would try to renew it and keep Supabase's own lock (`navigator.locks`) for up to ~30 s
    // (`AUTO_REFRESH_TICK_DURATION_MS` in `@supabase/auth-js`), queueing every other auth call of this tab.
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const offlineCookieUserId = readSupabaseAuthCookieUserId(document.cookie)
      const offlineRecord = offlineCookieUserId ? await readSessionRecord() : null

      if (offlineCookieUserId && offlineRecord?.ownerId === offlineCookieUserId) {
        return offlineRecord.ownerId
      }
    }

    const answer = await Promise.race<SessionAnswer>([
      createClient()
        .auth.getSession()
        .then(
          ({ data, error }): SessionAnswer => ({
            kind: 'answer',
            userId: data.session?.user.id ?? null,
            networkError: isRetryableNetworkError(error),
          }),
          (error: unknown): SessionAnswer => ({ kind: 'answer', userId: null, networkError: isRetryableNetworkError(error) })
        ),
      new Promise<SessionAnswer>((resolve) => {
        timer = setTimeout(() => resolve({ kind: 'timeout' }), OWNER_SESSION_TIMEOUT_MS)
      }),
    ])

    const sessionUserId = answer.kind === 'answer' ? answer.userId : null

    if (sessionUserId) {
      return sessionUserId
    }

    const cookieUserId = readSupabaseAuthCookieUserId(document.cookie)
    const record = cookieUserId ? await readSessionRecord() : null

    return decideLocalOwnerId({
      sessionUserId,
      timedOut: answer.kind === 'timeout',
      networkError: answer.kind === 'answer' && answer.networkError,
      onLine: typeof navigator === 'undefined' ? true : navigator.onLine,
      cookieUserId,
      recordOwnerId: record?.ownerId ?? null,
    })
  } catch {
    return null
  } finally {
    if (timer) {
      clearTimeout(timer)
    }
  }
}

import { PRELOAD_MIN_INTERVAL_MS } from '@/features/offline/constants/offline.constants'
import type { OfflineLocale } from '@/features/offline/constants/offline.constants'
import type { OfflinePreloadStatus } from '@/features/offline/types/offline-storage.types'

export interface ShouldRunPreloadInput {
  now: number
  /** Result of the last preload of this owner (`preload:status`), or `null` when there is none. */
  lastStatus: Pick<OfflinePreloadStatus, 'ownerId' | 'locale' | 'storeIds' | 'finishedAt'> | null
  ownerId: string
  locale: OfflineLocale
  /** Ids of the stores the session lists now (any order). */
  storeIds: readonly string[]
  /** The person asked for it ("Actualizar datos guardados"). */
  force?: boolean
  minIntervalMs?: number
}

/**
 * Whether the preload has to run: the first time, when the owner, the stores or the locale changed, when more than
 * `PRELOAD_MIN_INTERVAL_MS` (6 h) passed since the last one finished, or when the person asks. A clock set back
 * (last run in the future) counts as old: better one extra preload than data that never refreshes.
 */
export function shouldRunPreload(input: ShouldRunPreloadInput): boolean {
  const { lastStatus } = input

  if (input.force || !lastStatus) {
    return true
  }

  if (lastStatus.ownerId !== input.ownerId || lastStatus.locale !== input.locale) {
    return true
  }

  const known = [...lastStatus.storeIds].sort().join('|')
  const current = [...input.storeIds].sort().join('|')

  if (known !== current) {
    return true
  }

  const finishedAt = Date.parse(lastStatus.finishedAt)

  if (Number.isNaN(finishedAt) || finishedAt > input.now) {
    return true
  }

  return input.now - finishedAt >= (input.minIntervalMs ?? PRELOAD_MIN_INTERVAL_MS)
}

/** Connection hints of the browser (`navigator.connection`), the subset that matters here. */
export interface ConnectionHints {
  saveData?: boolean
  effectiveType?: string
}

/** The catalog is the heavy part: skipped with `saveData` or a `2g` / `slow-2g` connection, retried next time. */
export function shouldSkipCatalog(connection: ConnectionHints | null | undefined): boolean {
  if (!connection) {
    return false
  }

  return connection.saveData === true || connection.effectiveType === '2g' || connection.effectiveType === 'slow-2g'
}

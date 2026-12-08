'use client'

import { useSyncExternalStore } from 'react'

import {
  getOfflineFreshness,
  subscribeOfflineFreshness,
} from '@/features/offline/utils/offline-freshness-store'
import type { OfflineFreshness } from '@/features/offline/utils/offline-freshness-store'

const SERVER_SNAPSHOT: OfflineFreshness = { isDocumentFromCache: false, savedAt: null, documentPath: null }

/** Whether the document on screen is the saved copy, and when it was saved. The server snapshot is "not a copy". */
export function useOfflineFreshness(): OfflineFreshness {
  return useSyncExternalStore(subscribeOfflineFreshness, getOfflineFreshness, () => SERVER_SNAPSHOT)
}

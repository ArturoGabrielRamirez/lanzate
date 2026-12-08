'use client'

import { useEffect } from 'react'

import { SavedDataBanner } from '@/features/offline/components/saved-data-banner'
import { useIsOnline } from '@/features/offline/hooks/use-is-online'
import { useOfflineFreshness } from '@/features/offline/hooks/use-offline-freshness'
import { clearOfflineFreshness } from '@/features/offline/utils/offline-freshness-store'
import { splitLocalePath } from '@/features/offline/utils/sw-routing'
import { usePathname } from '@/i18n/navigation'

/**
 * Strip for the two saved home pages (`/dashboard` and the store `operations` home). Renders nothing unless the
 * document on screen is the copy saved on the device (answer of `OfflineFreshnessStamp`, not a clock comparison): with a
 * connection and a fresh page it never shows. With a connection and a copy (slow network) it offers "Actualizar".
 *
 * Only the first document of the tab can be a copy. The strip shows only on that document's path, and when it
 * unmounts (the person navigated inside the app) the answer is dropped, so coming back to the page shows what the
 * server sent.
 */
export function SavedCopyBanner() {
  const { isDocumentFromCache, savedAt, documentPath } = useOfflineFreshness()
  const isOnline = useIsOnline()
  const pathname = usePathname()

  useEffect(() => clearOfflineFreshness, [])

  // Without a saved time there is nothing honest to say about how old it is.
  if (!isDocumentFromCache || !savedAt || documentPath !== splitLocalePath(pathname).path) {
    return null
  }

  return (
    <SavedDataBanner
      variant="copy"
      savedAt={savedAt}
      readOnly={!isOnline}
      onRefresh={isOnline ? () => window.location.reload() : undefined}
    />
  )
}

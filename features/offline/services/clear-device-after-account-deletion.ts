import { clearOfflineData } from '@/features/offline/services/clear-offline-data'

/**
 * Wipes this browser after an account was deleted: the offline data INCLUDING the queue of sales (they can no longer be
 * uploaded), and then everything in `localStorage` and `sessionStorage` (AI chat, drafts, preferences...). It is the
 * only sign-out path that cleans everything; a normal sign-out keeps what is not the person's private data.
 *
 * Order matters: `clearOfflineData` reads the `pos:*` keys from `localStorage`, so the full clear goes after it.
 * Never throws (a blocked storage must not stop the redirect to the login page).
 */
export async function clearDeviceAfterAccountDeletion(): Promise<void> {
  await clearOfflineData({ keepQueue: false })

  try {
    localStorage.clear()
    sessionStorage.clear()
  } catch (error) {
    console.warn('[offline] could not clear the browser storage', error)
  }
}

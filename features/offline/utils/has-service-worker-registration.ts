/** Whether a service worker is registered: with none, a `null` answer means "nothing to do", not "failed". */
export async function hasServiceWorkerRegistration(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return false
  }

  try {
    return Boolean(await navigator.serviceWorker.getRegistration())
  } catch {
    return false
  }
}

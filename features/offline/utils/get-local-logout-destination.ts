import { LAYOUT_HOME_ROUTE } from '@/features/layout/constants/routes'

/**
 * Get Local Logout Destination
 *
 * Where the page goes after a sign-out that finished on this device (`onLocalSuccess`). With a connection it is the
 * home page, as always. Without one, the home page is a public page the service worker does not serve, so the browser
 * would show its own "no internet" screen: it goes to a private page instead (`/<locale>/dashboard`), which the worker
 * answers with the app's "no connection" screen (nothing is saved after the sign-out) and which, once the network
 * is back, the server sends to the login (branch-plan row 24).
 */
export function getLocalLogoutDestination(locale: string, online: boolean): string {
  return online ? LAYOUT_HOME_ROUTE : `/${locale}/dashboard`
}

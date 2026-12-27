/**
 * Get Local Logout Destination Tests
 *
 * Covers where the page goes after a local sign-out: the home page with a connection, and a private page (the one the
 * service worker answers with the "no connection" screen) without it, in the person's language.
 */

import { describe, expect, it } from 'bun:test'

import { LAYOUT_HOME_ROUTE } from '@/features/layout/constants/routes'
import { getLocalLogoutDestination } from '@/features/offline/utils/get-local-logout-destination'

describe('getLocalLogoutDestination', () => {
  it('with a connection: the home page, as always', () => {
    expect(getLocalLogoutDestination('es', true)).toBe(LAYOUT_HOME_ROUTE)
  })

  it('without a connection: the dashboard of the person\'s language, which the service worker answers with the offline screen', () => {
    expect(getLocalLogoutDestination('es', false)).toBe('/es/dashboard')
    expect(getLocalLogoutDestination('en', false)).toBe('/en/dashboard')
  })
})

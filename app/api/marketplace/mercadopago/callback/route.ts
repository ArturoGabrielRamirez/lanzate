/**
 * MercadoPago OAuth Connect Callback
 *
 * GET /api/marketplace/mercadopago/callback?code=...&state=...
 *
 * Destination MercadoPago redirects the seller's browser to after they
 * authorize (or deny) the Connect request from
 * initiateMercadoPagoConnectAction. `state` is the HMAC-signed storeId from
 * connect-state.ts — verified here before trusting which store to connect.
 *
 * No locale context is available at this entry point (MP calls back with
 * whatever URL was registered in its app config), so the redirect back
 * into the app uses the default locale, same reasoning as the Facebook
 * data-deletion callback.
 */
import { NextResponse } from 'next/server'

import { completeMercadoPagoConnectService } from '@/features/marketplace/services/complete-mercadopago-connect.service'
import { verifyConnectState } from '@/features/marketplace/utils/connect-state'
import { routing } from '@/i18n/routing'
import { prisma } from '@/lib/prisma'

async function redirectToSettings(storeId: string | null, appUrl: string, query: string): Promise<Response> {
  const store = storeId ? await prisma.store.findUnique({ where: { id: storeId }, select: { subdomain: true } }) : null

  const destination = store
    ? `${appUrl}/${routing.defaultLocale}/stores/${store.subdomain}/settings/payments?${query}`
    : `${appUrl}/${routing.defaultLocale}/dashboard?${query}`

  return NextResponse.redirect(destination)
}

export async function GET(request: Request): Promise<Response> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? ''
  const { searchParams } = new URL(request.url)

  const code = searchParams.get('code')
  const state = searchParams.get('state')
  const mpError = searchParams.get('error')

  if (!state) {
    return redirectToSettings(null, appUrl, 'mp_error=invalid_state')
  }

  const storeId = verifyConnectState(state)
  if (!storeId) {
    return redirectToSettings(null, appUrl, 'mp_error=invalid_state')
  }

  if (mpError || !code) {
    return redirectToSettings(storeId, appUrl, `mp_error=${encodeURIComponent(mpError ?? 'missing_code')}`)
  }

  try {
    await completeMercadoPagoConnectService(storeId, code)
    return redirectToSettings(storeId, appUrl, 'mp_connected=1')
  } catch (error) {
    console.error('[MercadoPago Connect Callback] Failed to complete connection:', error)
    return redirectToSettings(storeId, appUrl, 'mp_error=exchange_failed')
  }
}

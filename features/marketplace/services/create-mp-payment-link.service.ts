import { Preference } from 'mercadopago'

import { MP_EXCLUDED_PAYMENT_TYPES } from '@/features/marketplace/constants/mp-payment-link.constants'
import { resolveSellerCheckoutCredentialsService } from '@/features/marketplace/services/resolve-seller-checkout-credentials.service'
import type { CreateMpPaymentLinkInput, MpPaymentLink } from '@/features/marketplace/types/marketplace.types'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'

/** MercadoPago rejects auto_return unless the success URL is public HTTPS (mp-integrate LOCK 6). */
function isPublicHttpsUrl(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url)
    return protocol === 'https:' && !['localhost', '127.0.0.1', '0.0.0.0'].includes(hostname) && !hostname.endsWith('.localhost')
  } catch {
    return false
  }
}

/**
 * Create a Mercado Pago payment link (Checkout Pro preference) charged to the
 * store's own connected account (block 2). The one place the POS QR and the
 * storefront build their links, so both get the same rules:
 * - the store's OAuth token and Lanzate's marketplace_fee (never a shared token);
 * - it expires (expires + expiration_date_to);
 * - no cash vouchers or ATM (M24);
 * - notification_url to the webhook, external_reference to find it again;
 * - back_urls when given, with auto_return only for a public HTTPS origin;
 * - always init_point — sandbox_init_point no longer works.
 */
export async function createMpPaymentLinkService(input: CreateMpPaymentLinkInput): Promise<MpPaymentLink> {
  const { accessToken, marketplaceFee } = await resolveSellerCheckoutCredentialsService(input.storeId, input.storeOwnerId, input.amount)

  const now = new Date()
  const preference = await new Preference(getMercadoPagoConfigForToken(accessToken)).create({
    body: {
      items: [
        {
          id: input.itemId,
          title: input.title,
          quantity: 1,
          unit_price: input.amount,
          ...(input.currency && { currency_id: input.currency }),
        },
      ],
      external_reference: input.externalReference,
      notification_url: process.env.MP_WEBHOOK_URL ?? undefined,
      marketplace_fee: marketplaceFee,
      expires: true,
      expiration_date_from: now.toISOString(),
      expiration_date_to: input.expiresAt.toISOString(),
      payment_methods: { excluded_payment_types: MP_EXCLUDED_PAYMENT_TYPES },
      ...(input.backUrls && { back_urls: input.backUrls }),
      ...(input.backUrls && isPublicHttpsUrl(input.backUrls.success) && { auto_return: 'approved' }),
    },
  })

  const preferenceId = preference.id ? String(preference.id) : ''
  const initPoint = preference.init_point ?? ''
  if (!preferenceId || !initPoint) throw new Error('MercadoPago did not return a payment link')

  return { preferenceId, initPoint, expiresAt: input.expiresAt }
}

/**
 * Get MercadoPago Config For Token
 *
 * Builds a `MercadoPagoConfig` scoped to a single connected seller's access
 * token. Unlike `features/billing/utils/mercadopagoConfig.ts` (a lazy
 * singleton for the platform's own token), this is never cached — every
 * store has its own token, so a module-level singleton would leak one
 * seller's credentials into another's requests.
 *
 * @example
 * const config = getMercadoPagoConfigForToken(decryptedAccessToken)
 * const preference = await new Preference(config).create({ body: {...} })
 */

import { MercadoPagoConfig } from 'mercadopago'

export function getMercadoPagoConfigForToken(accessToken: string): MercadoPagoConfig {
  return new MercadoPagoConfig({ accessToken })
}

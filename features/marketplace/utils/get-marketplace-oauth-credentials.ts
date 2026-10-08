export interface MarketplaceOAuthCredentials {
  clientId: string
  clientSecret: string
}

/**
 * Reads the marketplace app's OAuth credentials (distinct from the simple
 * `MP_ACCESS_TOKEN` used for subscription billing — these identify the
 * platform's MercadoPago *application* for the OAuth Connect flow).
 *
 * @throws if either env var is missing
 */
export function getMarketplaceOAuthCredentials(): MarketplaceOAuthCredentials {
  const clientId = process.env.MP_MARKETPLACE_CLIENT_ID
  const clientSecret = process.env.MP_MARKETPLACE_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error('MP_MARKETPLACE_CLIENT_ID and MP_MARKETPLACE_CLIENT_SECRET environment variables are required')
  }

  return { clientId, clientSecret }
}

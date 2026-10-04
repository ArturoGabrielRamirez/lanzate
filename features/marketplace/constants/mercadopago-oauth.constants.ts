/** Refresh connections proactively this many days before the token expires. */
export const MP_TOKEN_REFRESH_WINDOW_DAYS = 15;

export function getMercadoPagoOAuthRedirectUri(): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) {
    throw new Error('NEXT_PUBLIC_APP_URL is required to build the MercadoPago OAuth redirect URI');
  }
  return `${appUrl}/api/marketplace/mercadopago/callback`;
}

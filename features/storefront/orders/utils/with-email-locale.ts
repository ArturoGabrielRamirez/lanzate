import { ORDER_CONFIRMATION_EMAIL_LOCALE } from '@/features/storefront/orders/constants/order-confirmation-email.constants'

/** The same URL with the mail's language in front of the path: "/s/shop/orders/1" -> "/es/s/shop/orders/1". */
export function withEmailLocale(url: string): string {
  const parsed = new URL(url)
  parsed.pathname = `/${ORDER_CONFIRMATION_EMAIL_LOCALE}${parsed.pathname}`
  return parsed.toString()
}

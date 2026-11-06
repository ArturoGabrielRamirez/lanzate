/** Unpaid online orders the same buyer (email or account) may have open per store (block 3). */
export const MAX_OPEN_UNPAID_ORDERS_PER_BUYER = 3

/**
 * Unpaid online orders from the same IP may have open per store (block 3, C4):
 * higher than the buyer limit because an IP can be many real buyers at once
 * (mobile data, a shared office or home wifi).
 */
export const MAX_OPEN_UNPAID_ORDERS_PER_IP = 15

/** Online orders from one IP per store in the last hour (block 3). */
export const MAX_ORDERS_PER_IP_PER_HOUR = 10

/**
 * Public Mercado Pago actions of the storefront (A5): each one spends the
 * store's MP token without a session, so an IP gets this many per window.
 * Generous for a buyer — the link is asked for once per "Pagar", the return
 * check once per return from Mercado Pago.
 */
export const STOREFRONT_MP_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000
export const MAX_MP_LINK_REQUESTS_PER_IP = 20
export const MAX_MP_RETURN_CHECKS_PER_IP = 30

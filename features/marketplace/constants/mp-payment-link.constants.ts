/** Cash vouchers (Rapipago, Pago Fácil) and ATM payments settle days later — never offered (M24). */
export const MP_EXCLUDED_PAYMENT_TYPES = [{ id: 'ticket' }, { id: 'atm' }]

/** How long a storefront payment link can be paid; the buyer can get a new one from the order page (block 2). */
export const STOREFRONT_MP_LINK_TTL_MS = 30 * 60 * 1000

/** An existing storefront link is reused only if it stays payable at least this long. */
export const STOREFRONT_MP_LINK_MIN_REMAINING_MS = 2 * 60 * 1000

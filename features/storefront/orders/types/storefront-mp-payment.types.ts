/** A Mercado Pago payment link for an online order (block 2). */
export type StorefrontMpPaymentLink = {
  /** Checkout Pro link the buyer is redirected to. */
  initPoint: string
  /** ISO date — until when the link can be paid. */
  expiresAt: string
}

/** What the order page learned when the buyer came back from Mercado Pago. */
export type StorefrontMpReturnResult = {
  /** The payment as Mercado Pago reports it (never the URL's `status`). */
  mpStatus: string
  /** Whether the order is now fully paid. */
  paid: boolean
}

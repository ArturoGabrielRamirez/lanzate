/**
 * Texts of the order confirmation email that are built in code (the lines of the
 * totals, the account data labels and the sentences about delivery), in the
 * voseo used for buyers. The rest of the wording lives in the template.
 */

export const ORDER_CONFIRMATION_TOTAL_LABELS = {
  subtotal: 'Subtotal',
  discount: 'Descuento',
  tax: 'Impuestos',
  shipping: 'Envío',
  surcharge: 'Recargo por medio de pago',
  total: 'Total',
} as const

export const ORDER_CONFIRMATION_ACCOUNT_LABELS = {
  alias: 'Alias',
  cbu: 'CBU',
  bank: 'Banco',
  accountHolder: 'Titular',
} as const

export const ORDER_CONFIRMATION_FULFILLMENT_NOTES = {
  pickup: (branchName: string) => `Retirás tu pedido en ${branchName}.`,
  delivery: (branchName: string) => `Te lo enviamos desde ${branchName}.`,
} as const

export const ORDER_CONFIRMATION_DIGITAL_NOTE =
  'Los productos digitales vas a poder descargarlos cuando se acredite el pago; te avisamos por mail con los enlaces.'

/** The mail is written in Spanish, so its links open the store in Spanish (no prefix: the page follows the browser's language). */
export const ORDER_CONFIRMATION_EMAIL_LOCALE = 'es'

export const ORDER_CONFIRMATION_DEADLINE_LOCALE = 'es-AR'
export const ORDER_CONFIRMATION_DEADLINE_TIME_ZONE = 'America/Argentina/Buenos_Aires'

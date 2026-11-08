/**
 * Payment Method Key
 *
 * What tells payment methods apart: a custom "Otro" method by its customKey
 * (a UUID, never equal to an OrderPaymentMethod name), every other method by
 * its method. Same idea as getKey in the branch payment-methods form, shared
 * by the POS screen, the POS server, "Agregar pago" and "Cambiar medio"
 * (sales-bajo-custom-method-surcharge.md).
 */
export function paymentMethodKey({ method, customKey }: { method: string; customKey?: string | null }): string {
  return customKey || method
}

/**
 * Splits a key back into what a payment carries: a standard method name, or
 * OTHER plus the custom method's key. `standardMethods` are the values a key
 * can be when it isn't a custom one.
 */
export function splitPaymentMethodKey(
  key: string,
  standardMethods: readonly string[],
): { method: string; customKey?: string } {
  return standardMethods.includes(key) ? { method: key } : { method: 'OTHER', customKey: key }
}

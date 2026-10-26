/**
 * Safely reads a string value from an OrderPayment.metadata (Json? Prisma field).
 * Returns undefined when the key is absent, null, not a string, or blank.
 */
export function getMetaString(metadata: unknown, key: string): string | undefined {
  if (!metadata || typeof metadata !== 'object') return undefined
  const val = (metadata as Record<string, unknown>)[key]
  return typeof val === 'string' && val.trim() ? val.trim() : undefined
}

/**
 * Safely reads a numeric value from an OrderPayment.metadata (Json? Prisma field).
 * Returns undefined when the key is absent or not a finite number.
 */
export function getMetaNumber(metadata: unknown, key: string): number | undefined {
  if (!metadata || typeof metadata !== 'object') return undefined
  const val = (metadata as Record<string, unknown>)[key]
  return typeof val === 'number' && Number.isFinite(val) ? val : undefined
}

/**
 * Cash change of an order for the receipt.
 *
 * Sales created since the POS server validates payments store the change apart
 * (cash payment amount = what it covers, metadata.change = what was returned).
 * Older sales stored the tendered amount, so their change is derived as
 * cash − total.
 */
export function getCashChange(
  payments: Array<{ method: string; amount: number; metadata?: unknown }>,
  orderTotal: number,
): number {
  const cashPayments = payments.filter((p) => p.method === 'CASH')
  const stored = cashPayments.reduce((sum, p) => sum + (getMetaNumber(p.metadata, 'change') ?? 0), 0)
  if (stored > 0) return stored

  const cashTotal = cashPayments.reduce((sum, p) => sum + p.amount, 0)
  const legacyChange = cashTotal - orderTotal
  return legacyChange > 0.005 ? legacyChange : 0
}

/**
 * What the customer handed over in cash, stored apart since the POS server keeps
 * the change out of the captured amount. Undefined for payments without it
 * (non-cash, legacy sales).
 */
export function getCashTendered(metadata: unknown): number | undefined {
  return getMetaNumber(metadata, 'tendered')
}

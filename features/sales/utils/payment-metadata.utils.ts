/**
 * Safely reads a string value from an OrderPayment.metadata (Json? Prisma field).
 * Returns undefined when the key is absent, null, not a string, or blank.
 */
export function getMetaString(metadata: unknown, key: string): string | undefined {
  if (!metadata || typeof metadata !== 'object') return undefined
  const val = (metadata as Record<string, unknown>)[key]
  return typeof val === 'string' && val.trim() ? val.trim() : undefined
}

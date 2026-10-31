import { Prisma } from '@prisma/client'

/**
 * Unique Violation Fields
 *
 * Which columns a unique-constraint error (P2002) collided on. With Prisma 7
 * and @prisma/adapter-pg the error carries no `meta.target`: the columns come
 * in `meta.driverAdapterError.cause.constraint.fields`, parsed from Postgres'
 * detail, with the DATABASE names (`store_id`, `sale_number`). `meta.target`
 * (Prisma field names) is still read as a fallback for engines that set it.
 *
 * Returns null when the error is not a P2002 or carries no columns.
 */
export function uniqueViolationFields(error: unknown): string[] | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') return null

  const meta = error.meta as
    | { target?: unknown; driverAdapterError?: { cause?: { constraint?: { fields?: unknown } } } }
    | undefined
  const fields = meta?.driverAdapterError?.cause?.constraint?.fields ?? meta?.target
  if (!Array.isArray(fields) || fields.length === 0) return null
  return fields.map((field) => String(field).replace(/"/g, ''))
}

/**
 * Is Unique Violation On
 *
 * True when a P2002 collided on exactly these columns. Accepts either naming
 * (`saleNumber` or `sale_number`): both sides are compared without
 * underscores and case, so callers can pass the Prisma field names.
 *
 * @example
 * if (isUniqueViolationOn(error, ['storeId', 'channel', 'clientReferenceId'])) ...
 */
export function isUniqueViolationOn(error: unknown, fields: string[]): boolean {
  const collided = uniqueViolationFields(error)
  if (!collided || collided.length !== fields.length) return false

  const normalize = (field: string) => field.replace(/_/g, '').toLowerCase()
  const expected = new Set(fields.map(normalize))
  return collided.every((field) => expected.has(normalize(field)))
}

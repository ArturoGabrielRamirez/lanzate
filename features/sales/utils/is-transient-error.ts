import { Prisma } from '@prisma/client'

/** Prisma codes that mean "the database was unreachable or busy", not "the data is wrong". */
const TRANSIENT_PRISMA_CODES = new Set(['P1001', 'P1002', 'P1008', 'P1017', 'P2024', 'P2028', 'P2034'])

const TRANSIENT_NETWORK_PATTERN = /fetch failed|network|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|socket hang up|timed? ?out|aborted/i

function httpStatusOf(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null
  const candidate = error as { status?: unknown; statusCode?: unknown; cause?: unknown }
  for (const value of [candidate.status, candidate.statusCode]) {
    if (typeof value === 'number') return value
  }
  return null
}

/**
 * Whether a failure while processing a MercadoPago notification is worth a
 * retry (block 1, audit C3): MercadoPago down or slow (5xx, 429, network),
 * or the database unreachable. A 4xx from MercadoPago (payment not found,
 * wrong token) or a data problem won't fix itself by retrying.
 *
 * Unknown errors count as transient: MercadoPago retrying a notification
 * whose processing is idempotent costs nothing, while dropping it loses a
 * payment confirmation.
 */
export function isTransientError(error: unknown): boolean {
  const status = httpStatusOf(error)
  if (status !== null) return status >= 500 || status === 429

  // MercadoPago's SDK throws the API's error body as a plain object
  // ({ error: 'resource not found', message, cause }): an answer, not an outage
  if (error && typeof error === 'object' && !(error instanceof Error) && ('error' in error || 'cause' in error)) return false

  if (error instanceof Prisma.PrismaClientKnownRequestError) return TRANSIENT_PRISMA_CODES.has(error.code)
  if (error instanceof Prisma.PrismaClientValidationError) return false

  if (error instanceof Error && TRANSIENT_NETWORK_PATTERN.test(`${error.name} ${error.message}`)) return true

  return true
}

/** A readable message for any thrown value — MercadoPago's SDK throws plain objects, not Errors. */
export function errorMessageOf(error: unknown): string {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    const status = 'status' in error ? ` (${String(error.status)})` : ''
    return `${error.message}${status}`
  }
  return 'Unknown error'
}

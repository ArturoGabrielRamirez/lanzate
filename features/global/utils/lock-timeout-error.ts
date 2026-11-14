import { POSTGRES_LOCK_NOT_AVAILABLE_CODE, POSTGRES_LOCK_TIMEOUT_MESSAGE } from '@/features/global/constants/transaction.constants'

/**
 * Is Lock Timeout Error
 *
 * True when a database error is Postgres giving up on a row lock because
 * `lock_timeout` ran out (SQLSTATE 55P03, "canceling statement due to lock
 * timeout"): another transaction held the row for the 10 s every connection
 * allows (lib/prisma.ts) or a `SET LOCAL lock_timeout` asks for.
 *
 * With Prisma 7 and @prisma/adapter-pg, 55P03 is not one of the codes the
 * adapter maps to a Prisma error of its own, so it reaches the caller in one
 * of these shapes, all read here:
 *
 * - a raw query (`$queryRaw` / `$executeRaw`, which is how every explicit
 *   `SELECT ... FOR ...` lock is taken): `PrismaClientKnownRequestError`
 *   `P2010`, message "Raw query failed. Code: `55P03`. ...", with the driver
 *   error in `meta.driverAdapterError.cause` (`originalCode`, `code`);
 * - a model query (an `update` or `insert` that waits on someone else's
 *   lock): the adapter's own error, with the same `cause`, either thrown as is
 *   or wrapped by the client with the Postgres message in its text.
 *
 * The message is read as a last resort, for a wrapper that keeps the text but
 * not the structured cause.
 */
export function isLockTimeoutError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false

  const candidate = error as {
    code?: unknown
    message?: unknown
    cause?: unknown
    meta?: { code?: unknown; driverAdapterError?: { cause?: unknown } }
  }

  if (candidate.code === POSTGRES_LOCK_NOT_AVAILABLE_CODE) return true
  if (candidate.meta?.code === POSTGRES_LOCK_NOT_AVAILABLE_CODE) return true
  if (hasLockNotAvailableCode(candidate.meta?.driverAdapterError?.cause)) return true
  if (hasLockNotAvailableCode(candidate.cause)) return true

  if (typeof candidate.message !== 'string') return false
  return (
    candidate.message.includes(`\`${POSTGRES_LOCK_NOT_AVAILABLE_CODE}\``) ||
    candidate.message.includes(POSTGRES_LOCK_TIMEOUT_MESSAGE)
  )
}

/** The driver error as @prisma/adapter-pg hands it over: `originalCode` always, `code` when it has no mapping of its own. */
function hasLockNotAvailableCode(cause: unknown): boolean {
  if (!cause || typeof cause !== 'object') return false

  const { originalCode, code } = cause as { originalCode?: unknown; code?: unknown }
  return originalCode === POSTGRES_LOCK_NOT_AVAILABLE_CODE || code === POSTGRES_LOCK_NOT_AVAILABLE_CODE
}

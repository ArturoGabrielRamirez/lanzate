/**
 * Options for interactive transactions that sell, pay, cancel, refund or move
 * stock (sales-full-audit-2026-10-28.md, A3).
 *
 * Prisma's defaults are timeout 5000 ms / maxWait 2000 ms, shorter than the
 * 10 s lock_timeout these transactions allow for a row lock: a sale waiting
 * on a busy stock row died before its own lock wait did, and a
 * cart of a few dozen lines ran out of time on network round trips alone.
 * 20 s covers a full lock wait plus the work; maxWait 5 s waits a bit longer
 * for a pooled connection on a busy register.
 *
 * That 10 s only holds where the transaction runs
 * `SET LOCAL lock_timeout = '10s'`: behind the Supabase pooler the startup
 * option in lib/prisma.ts is ignored and lock_timeout is 0 (see the comment
 * there).
 */
export const STOCK_TRANSACTION_OPTIONS = { timeout: 20000, maxWait: 5000 } as const

/**
 * Postgres SQLSTATE `lock_not_available`: what a statement fails with when its
 * wait for a row lock outlasts `lock_timeout` (read by `isLockTimeoutError`).
 */
export const POSTGRES_LOCK_NOT_AVAILABLE_CODE = '55P03'

/** The text Postgres sends with that code when the cause is `lock_timeout`. */
export const POSTGRES_LOCK_TIMEOUT_MESSAGE = 'canceling statement due to lock timeout'

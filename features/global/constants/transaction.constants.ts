/**
 * Options for interactive transactions that sell, pay, cancel, refund or move
 * stock (sales-full-audit-2026-10-28.md, A3).
 *
 * Prisma's defaults are timeout 5000 ms / maxWait 2000 ms, shorter than the
 * 10 s lock_timeout these transactions allow for a row lock (lib/prisma.ts):
 * a sale waiting on a busy stock row died before its own lock wait did, and a
 * cart of a few dozen lines ran out of time on network round trips alone.
 * 20 s covers a full lock wait plus the work; maxWait 5 s waits a bit longer
 * for a pooled connection on a busy register.
 */
export const STOCK_TRANSACTION_OPTIONS = { timeout: 20000, maxWait: 5000 } as const

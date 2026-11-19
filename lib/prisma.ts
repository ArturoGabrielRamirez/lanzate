import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import { Pool } from 'pg'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
  pool: Pool | undefined
}

// Create a PostgreSQL connection pool
const pool = globalForPrisma.pool ?? new Pool({
  connectionString: process.env.PRISMA_DATABASE_URL,
  // Fail fast if pool is exhausted (prevents indefinite hangs on connection wait)
  connectionTimeoutMillis: 10000,
  // Startup lock timeout. Only applies to direct connections: the Supabase
  // pooler behind PRISMA_DATABASE_URL drops startup options, so in production
  // lock_timeout is 0 (no limit; measured 2026-11-18). Transactions that need
  // a limit must run `SET LOCAL lock_timeout = '10s'` themselves (cash
  // registers and store lifecycle services do). A role-level default
  // (ALTER ROLE ... SET lock_timeout) is planned for after the cash registers
  // release — see agent-os/specs/2026-11-10-cajas/HALLAZGOS.md (pooler entry).
  options: '-c lock_timeout=10000ms',
})

// Create the Prisma adapter
const adapter = new PrismaPg(pool)

// Initialize Prisma Client with the adapter
export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  adapter,
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
})

// Cache instances in development to prevent multiple instances
if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
  globalForPrisma.pool = pool
}

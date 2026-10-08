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
  // Set per-connection lock timeout so hung lock waits fail fast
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

import { type prisma } from '@/lib/prisma';

/**
 * Prisma Transaction Client Type
 *
 * Type for the transaction client passed to transaction callbacks.
 * Used for functions that can work within or outside a transaction.
 */
export type PrismaTransactionClient = Parameters<
  Parameters<typeof prisma.$transaction>[0]
>[0];

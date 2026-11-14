/**
 * Bloqueo vencido REAL (lock_timeout, SQLSTATE 55P03) — DB test (tasks.md etapa 14b, tarea agregada el 2026-11-13)
 *
 * Una transacción retiene la fila de una tienda (`FOR UPDATE`) y otra espera con un
 * `SET LOCAL lock_timeout = '300ms'`. Se provoca dos veces: con una consulta cruda
 * (`$queryRaw ... FOR KEY SHARE`, como los bloqueos explícitos de cajas) y con un `update` de modelo.
 * Confirma contra una base la forma del error que `isLockTimeoutError` deduce de leer Prisma 7.2.0
 * y el adaptador `pg`, y que `actionWrapper` lo traduce a `errors.cashRegisters.busy`.
 *
 * Crea y borra filas reales: corre solo con `bun run test:db` (agent-os/test-database.md).
 */

import { Prisma } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { isLockTimeoutError } from '@/features/global/utils/lock-timeout-error';
import { prisma } from '@/lib/prisma';

setDefaultTimeout(60000);

const OWNER_EMAIL = 'lock-timeout-real-error-owner@test.com';

let storeId: string;

async function cleanup() {
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } });
}

/**
 * Holds the store row `FOR UPDATE` in one transaction while `wait` runs against it from another one,
 * then releases. Returns whatever `wait` threw (null if it did not throw).
 */
async function failWhileStoreIsHeld(wait: (tx: Prisma.TransactionClient) => Promise<unknown>): Promise<unknown> {
  let release: () => void = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  let holding: () => void = () => {};
  const isHolding = new Promise<void>((resolve) => {
    holding = resolve;
  });

  const holder = prisma.$transaction(async (tx) => {
    await tx.$queryRaw(Prisma.sql`SELECT id FROM stores WHERE id = ${storeId} FOR UPDATE`);
    holding();
    await released;
  });

  let thrown: unknown = null;
  try {
    await isHolding;
    try {
      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL lock_timeout = '300ms'`;
        await wait(tx);
      });
    } catch (error) {
      thrown = error;
    }
  } finally {
    release();
    await holder;
  }
  return thrown;
}

/** What the test prints so the real shape is on record. */
function describeShape(error: unknown): Record<string, unknown> {
  const candidate = error as {
    constructor?: { name?: string };
    code?: unknown;
    message?: string;
    cause?: unknown;
    meta?: unknown;
  };
  return {
    class: candidate.constructor?.name,
    isPrismaKnownRequestError: error instanceof Prisma.PrismaClientKnownRequestError,
    code: candidate.code,
    message: candidate.message?.slice(0, 200),
    meta: candidate.meta,
    cause: candidate.cause,
  };
}

beforeAll(async () => {
  await cleanup();
  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'locktimeoutrealerrorowner', supabaseId: 'lock-timeout-real-error-owner' },
  });
  const store = await prisma.store.create({
    data: { name: 'Lock Timeout Real Error Store', subdomain: 'lock-timeout-real-error-store', ownerId: owner.id },
  });
  storeId = store.id;
});

afterAll(async () => {
  await cleanup();
});

describe('un bloqueo vencido real llega como el error que isLockTimeoutError reconoce', () => {
  it('consulta cruda ($queryRaw ... FOR KEY SHARE): isLockTimeoutError → true, y actionWrapper devuelve busy', async () => {
    const error = await failWhileStoreIsHeld(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT id FROM stores WHERE id = ${storeId} FOR KEY SHARE`);
    });

    console.log('[lock-timeout shape: raw query]', JSON.stringify(describeShape(error), null, 2));

    expect(error).not.toBeNull();
    expect(isLockTimeoutError(error)).toBe(true);

    const result = await actionWrapper(async () => {
      throw error;
    });
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.BUSY);
  });

  it('update de modelo (espera la fila de la tienda): isLockTimeoutError → true, y actionWrapper devuelve busy', async () => {
    const error = await failWhileStoreIsHeld(async (tx) => {
      await tx.store.update({ where: { id: storeId }, data: { name: 'Renamed while held' } });
    });

    console.log('[lock-timeout shape: model update]', JSON.stringify(describeShape(error), null, 2));

    expect(error).not.toBeNull();
    expect(isLockTimeoutError(error)).toBe(true);

    const result = await actionWrapper(async () => {
      throw error;
    });
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.BUSY);
  });

  it('el error pasa por una acción real de punta a punta: actionWrapper envolviendo la transacción que espera', async () => {
    const result = await actionWrapper(async () => {
      const error = await failWhileStoreIsHeld(async (tx) => {
        await tx.$queryRaw(Prisma.sql`SELECT id FROM stores WHERE id = ${storeId} FOR KEY SHARE`);
      });
      throw error;
    });

    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.BUSY);
  });

  it('un error de la base que NO es un bloqueo (relación inexistente) no se confunde con uno', async () => {
    const error = await failWhileStoreIsHeld(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT 1 FROM table_that_does_not_exist`);
    });

    expect(error).not.toBeNull();
    expect(isLockTimeoutError(error)).toBe(false);
  });

  it('sin la tienda retenida, la misma consulta no vence', async () => {
    const rows = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL lock_timeout = '300ms'`;
      return tx.$queryRaw<{ id: string }[]>(Prisma.sql`SELECT id FROM stores WHERE id = ${storeId} FOR KEY SHARE`);
    });

    expect(rows).toHaveLength(1);
  });
});

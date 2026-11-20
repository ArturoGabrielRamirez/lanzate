import { expect } from 'bun:test';

/**
 * Runs `run`, which must reject, and checks the message of the error.
 *
 * It uses try/catch on purpose instead of `await expect(run()).rejects.toThrow(...)`: with the services that open
 * a Prisma transaction with its default options (createStoreService, createBranchService), that form takes the
 * whole 2 s `maxWait` and fails with "Transaction API error: Unable to start a transaction in the given time"
 * instead of the error the service threw. The same call under try/catch answers in about 15 ms. Found while
 * fixing `fix/stale-db-tests-stores`; the sibling `branch-store.service.dbtest.ts` already used try/catch.
 */
export async function expectRejection(run: () => Promise<unknown>, message: string): Promise<void> {
  let thrown: unknown = null;
  try {
    await run();
  } catch (error) {
    thrown = error;
  }

  expect(thrown).toBeInstanceOf(Error);
  expect((thrown as Error).message).toBe(message);
}

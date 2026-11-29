/**
 * listStoreCashRegistersData: the last opening of each register, against the throwaway database
 *
 * Run with `bun run test:db` (needs TEST_DATABASE_URL, see agent-os/test-database.md); never
 * directly with `bun test` against the project's own database.
 *
 * A register without shifts gets `null`; one with two shifts (one closed, one open) gets the
 * latest `openedAt` of the two, whatever their status.
 */

import { AccountType } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { listStoreCashRegistersData } from '@/features/cash-registers/data/list-store-cash-registers.data';
import { prisma } from '@/lib/prisma';

setDefaultTimeout(60000);

const OWNER_EMAIL = 'cash-last-shift-owner@test.com';

let ownerId: string;
let storeId: string;

async function cleanup() {
  await prisma.cashShift.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.cashRegister.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } });
}

beforeAll(async () => {
  await cleanup();
  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'cashlastshiftowner', supabaseId: 'cash-last-shift-owner' } });
  ownerId = owner.id;
  await prisma.subscription.create({ data: { userId: ownerId, accountType: AccountType.ENTERPRISE } });
  const store = await prisma.store.create({ data: { name: 'Last Shift Store', subdomain: 'cash-last-shift-store', ownerId } });
  storeId = store.id;
});

afterAll(async () => {
  await cleanup();
});

describe('listStoreCashRegistersData lastShiftOpenedAt', () => {
  it('is null without shifts and the latest openedAt (open or closed) with them', async () => {
    const branch = await prisma.branch.create({ data: { name: 'Main', storeId, isMain: true } });
    const never = await prisma.cashRegister.create({ data: { name: 'Sin turnos', storeId, branchId: branch.id } });
    const used = await prisma.cashRegister.create({ data: { name: 'Con turnos', storeId, branchId: branch.id } });

    const base = { storeId, branchId: branch.id, registerId: used.id, openedByUserId: ownerId, openingExpectedCash: 0, openingCountedCash: 0 };
    await prisma.cashShift.create({
      data: { ...base, status: 'CLOSED', openedAt: new Date('2026-11-01T12:00:00Z'), closedAt: new Date('2026-11-01T20:00:00Z') },
    });
    await prisma.cashShift.create({ data: { ...base, status: 'OPEN', openedAt: new Date('2026-11-28T22:30:00Z') } });

    const rows = await listStoreCashRegistersData(storeId, true);
    const byId = new Map(rows.map((row) => [row.id, row.lastShiftOpenedAt]));

    expect(byId.get(never.id)).toBeNull();
    expect(byId.get(used.id)).toEqual(new Date('2026-11-28T22:30:00Z'));
  });
});

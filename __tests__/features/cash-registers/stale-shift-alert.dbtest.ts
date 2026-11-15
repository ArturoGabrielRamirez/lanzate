/**
 * "Open for more than 24 h" alert — against the test database
 * (spec §4.13, S11; tasks.md stage 15)
 *
 * Calls `notifyStaleCashShiftsService` directly, with real shifts opened by
 * `openCashShiftService`. The threshold is moved with the service's own
 * parameters (`now`, `staleAfterMs`): `opened_at` is never edited by hand.
 *
 * - a shift younger than the threshold is not alerted and stays unclaimed;
 * - two runs one after the other: one alert (one notification for the owner
 *   and one for each supervisor, none for a cashier without the permission),
 *   and `stale_alerted_at` is the first run's `now`;
 * - two runs at the same time (`Promise.allSettled` of the real service):
 *   still one alert, whoever wins the conditional update;
 * - a shift of a store outside the release flag is never claimed nor alerted.
 *
 * The notifications are created fire-and-forget by `fireNotification`, so the
 * checks poll the table instead of reading it once.
 *
 * Own owner and own stores, cleaned by owner e-mail, always filtered by store.
 * The main store uses the id of `CASH_REGISTERS_PREVIEW_STORE_IDS[0]` (the
 * release flag is a hard-coded list; in this isolated database that id
 * collides with nothing), the other one an arbitrary id, on purpose.
 */

import { AccountType } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { notifyStaleCashShiftsService } from '@/features/cash-registers/services/notify-stale-cash-shifts.service';
import { openCashShiftService } from '@/features/cash-registers/services/open-cash-shift.service';
import { prisma } from '@/lib/prisma';

setDefaultTimeout(60000);

const PREVIEW_STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const HOUR = 60 * 60 * 1000;

const OWNER_EMAIL = 'stale-alert-owner@test.com';
const EMAILS = {
  supervisor: 'stale-alert-supervisor@test.com',
  cashier: 'stale-alert-cashier@test.com',
  outsider: 'stale-alert-outsider@test.com',
} as const;

let ownerId: string;
let branchId: string;
let storeOutsideId: string;
let supervisorId: string;
let cashierId: string;
let outsiderId: string;

async function cleanup() {
  const storeFilter = { store: { owner: { email: OWNER_EMAIL } } };
  await prisma.notification.deleteMany({ where: storeFilter });
  await prisma.cashMovement.deleteMany({ where: storeFilter });
  await prisma.cashShift.deleteMany({ where: storeFilter });
  await prisma.cashRegister.deleteMany({ where: storeFilter });
  await prisma.storeCashSettings.deleteMany({ where: storeFilter });
  await prisma.storeEmployee.deleteMany({ where: storeFilter });
  await prisma.branch.deleteMany({ where: storeFilter });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, ...Object.values(EMAILS)] } } });
}

/** The STALE_SHIFT notifications of one shift, always inside one store. */
function staleAlertsOf(storeId: string, shiftId: string) {
  return prisma.notification.findMany({
    where: { storeId, type: 'CASH_REGISTER_ALERT', payload: { path: ['shiftId'], equals: shiftId } },
    select: { userId: true, payload: true },
  });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Polls until the shift has `expected` alerts (the fan-out is fire-and-forget), then returns them. */
async function waitForAlerts(storeId: string, shiftId: string, expected: number, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  let alerts = await staleAlertsOf(storeId, shiftId);
  while (alerts.length < expected && Date.now() < deadline) {
    await sleep(100);
    alerts = await staleAlertsOf(storeId, shiftId);
  }
  return alerts;
}

async function openShift(registerName: string, userId: string, isOwner: boolean) {
  const register = await prisma.cashRegister.create({ data: { storeId: PREVIEW_STORE_ID, branchId, name: registerName } });
  const result = await openCashShiftService(
    { storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 0 },
    { userId, isOwner },
  );
  const shift = await prisma.cashShift.findUniqueOrThrow({ where: { id: result.shiftId } });
  return shift;
}

/**
 * Every case opens its own shift and closes it in `finally` (status only, never
 * `opened_at`), so no case can claim, alert or depend on another case's shift,
 * whatever the order.
 */
async function withOwnShift<T>(registerName: string, userId: string, isOwner: boolean, body: (shift: { id: string; openedAt: Date }) => Promise<T>) {
  const shift = await openShift(registerName, userId, isOwner);
  try {
    return await body({ id: shift.id, openedAt: shift.openedAt });
  } finally {
    await prisma.cashShift.updateMany({ where: { id: shift.id, storeId: PREVIEW_STORE_ID }, data: { status: 'CLOSED', closedAt: new Date() } });
  }
}

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'stalealertowner', supabaseId: 'stale-alert-owner' } });
  ownerId = owner.id;
  await prisma.subscription.create({ data: { userId: ownerId, accountType: AccountType.ENTERPRISE } });

  const users = await Promise.all(
    (Object.keys(EMAILS) as (keyof typeof EMAILS)[]).map((key) =>
      prisma.user.create({ data: { email: EMAILS[key], username: `stalealert${key}`, supabaseId: `stale-alert-${key}` } }),
    ),
  );
  [supervisorId, cashierId, outsiderId] = users.map((user) => user.id);

  const store = await prisma.store.create({
    data: { id: PREVIEW_STORE_ID, name: 'Stale Alert Store', subdomain: 'stale-alert-test-store', ownerId },
  });
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } });
  branchId = branch.id;
  await prisma.storeCashSettings.create({ data: { storeId: store.id, mode: 'OPTIONAL', closeTolerance: 0, blindClose: true } });

  await prisma.storeEmployee.createMany({
    data: [
      { storeId: store.id, userId: supervisorId, role: 'EMPLOYEE', can_supervise_cash_registers: true },
      { storeId: store.id, userId: cashierId, role: 'EMPLOYEE' },
    ],
  });

  // A store outside the release flag (its shift is created inside its own case)
  const storeOutside = await prisma.store.create({ data: { name: 'Stale Alert Outside Store', subdomain: 'stale-alert-outside-store', ownerId } });
  storeOutsideId = storeOutside.id;
  await prisma.branch.create({ data: { name: 'Main', storeId: storeOutside.id, isMain: true } });
});

afterAll(async () => {
  await cleanup();
});

describe('stale shift alert', () => {
  it('a shift newer than the threshold is not alerted and stays unclaimed', async () => {
    await withOwnShift('Caja joven', ownerId, true, async (shift) => {
      // Just opened, 24 h threshold, "now" is now: far from stale
      await notifyStaleCashShiftsService({ now: Date.now(), staleAfterMs: 24 * HOUR });
      // Just under the threshold: opened 23 h 59 min before "now"
      await notifyStaleCashShiftsService({ now: shift.openedAt.getTime() + 24 * HOUR - 60_000, staleAfterMs: 24 * HOUR });
      await sleep(500);

      const row = await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.id } });
      expect(row.staleAlertedAt).toBeNull();
      expect(await staleAlertsOf(PREVIEW_STORE_ID, shift.id)).toHaveLength(0);
    });
  });

  it('a short threshold with a later "now" alerts; the second run adds nothing', async () => {
    await withOwnShift('Caja vieja', ownerId, true, async (shift) => {
      const now = shift.openedAt.getTime() + 25 * HOUR;

      await notifyStaleCashShiftsService({ now, staleAfterMs: 24 * HOUR });
      // owner + the supervisor; the cashier has no "Supervisar cajas"
      const first = await waitForAlerts(PREVIEW_STORE_ID, shift.id, 2);
      expect(first.map((alert) => alert.userId).sort()).toEqual([ownerId, supervisorId].sort());
      expect(first.every((alert) => (alert.payload as { kind?: string }).kind === 'STALE_SHIFT')).toBe(true);

      const claimed = await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.id } });
      expect(claimed.staleAlertedAt?.getTime()).toBe(now);

      // Second run, later still: nothing new, and the claim keeps the first run's time
      await notifyStaleCashShiftsService({ now: now + HOUR, staleAfterMs: 24 * HOUR });
      await sleep(700);

      expect(await staleAlertsOf(PREVIEW_STORE_ID, shift.id)).toHaveLength(2);
      const afterSecond = await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.id } });
      expect(afterSecond.staleAlertedAt?.getTime()).toBe(now);
      // the cashier (no permission) never got it
      expect((await staleAlertsOf(PREVIEW_STORE_ID, shift.id)).some((alert) => alert.userId === cashierId)).toBe(false);
    });
  });

  it('two runs at the same time: still one alert for the shift', async () => {
    await withOwnShift('Caja concurrente', cashierId, false, async (shift) => {
      // The shift starts unclaimed: the earlier cases closed theirs
      expect((await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.id } })).staleAlertedAt).toBeNull();
      const now = shift.openedAt.getTime() + 25 * HOUR;

      const results = await Promise.allSettled([
        notifyStaleCashShiftsService({ now, staleAfterMs: 24 * HOUR }),
        notifyStaleCashShiftsService({ now, staleAfterMs: 24 * HOUR }),
      ]);
      expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);

      const alerts = await waitForAlerts(PREVIEW_STORE_ID, shift.id, 2);
      await sleep(700);
      const settled = await staleAlertsOf(PREVIEW_STORE_ID, shift.id);

      expect(alerts).toHaveLength(2);
      // one alert set (owner + supervisor), not two
      expect(settled.map((alert) => alert.userId).sort()).toEqual([ownerId, supervisorId].sort());

      const row = await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.id } });
      expect(row.staleAlertedAt?.getTime()).toBe(now);
    });
  });

  it('a shift of a store outside the release flag is never claimed nor alerted', async () => {
    const branchOutside = await prisma.branch.findFirstOrThrow({ where: { storeId: storeOutsideId } });
    const registerOutside = await prisma.cashRegister.create({ data: { storeId: storeOutsideId, branchId: branchOutside.id, name: 'Caja fuera' } });
    // The service refuses to open outside the flag, so the shift goes straight into the table
    const outsideShift = await prisma.cashShift.create({
      data: {
        storeId: storeOutsideId,
        branchId: branchOutside.id,
        registerId: registerOutside.id,
        openedByUserId: outsiderId,
        openingExpectedCash: 0,
        openingCountedCash: 0,
      },
    });

    await notifyStaleCashShiftsService({ now: Date.now() + 48 * HOUR, staleAfterMs: 24 * HOUR });
    await sleep(700);

    const shift = await prisma.cashShift.findUniqueOrThrow({ where: { id: outsideShift.id } });
    expect(shift.staleAlertedAt).toBeNull();
    expect(await staleAlertsOf(storeOutsideId, outsideShift.id)).toHaveLength(0);
  });
});

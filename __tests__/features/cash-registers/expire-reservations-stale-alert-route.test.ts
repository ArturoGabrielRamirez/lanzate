/**
 * Cron route /api/sales/expire-reservations with the stale cash shift alerts
 * (cash registers stage 15, spec §4.13)
 *
 * Without a database: the reservations job, the cron auth and the stale
 * service are mocked. A failure of the cash-registers part must change neither
 * the body nor the status of the reservations job; a failure of the
 * reservations job keeps answering 500 and skips the alerts.
 */

import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';

const HOUR = 60 * 60 * 1000;

describe('the cron route: a stale alerts failure does not change the answer', () => {
  const RESERVATIONS_RESULT = { checked: 3, cancelled: 2, paid: 1, failed: 0 };

  const expireReservationsService = mock(async () => RESERVATIONS_RESULT);
  mock.module('@/features/sales/services/expire-reservations.service', () => ({ expireReservationsService }));
  mock.module('@/features/global/utils/verify-cron-request', () => ({ isAuthorizedCronRequest: () => true }));

  const notifyStale = mock(async (input: { now: number; staleAfterMs: number }) => {
    void input;
    return { checked: 1, alerted: 1 };
  });
  mock.module('@/features/cash-registers/services/notify-stale-cash-shifts.service', () => ({ notifyStaleCashShiftsService: notifyStale }));

  const request = () => new Request('http://localhost/api/sales/expire-reservations', { method: 'POST', headers: { 'x-internal-secret': 'secret' } });

  beforeEach(() => {
    expireReservationsService.mockClear();
    notifyStale.mockClear();
    notifyStale.mockImplementation(async () => ({ checked: 1, alerted: 1 }));
  });

  it('runs the stale alerts with Date.now() and 24 hours, and answers the reservations result', async () => {
    const logSpy = spyOn(console, 'log').mockImplementation(() => {});
    const { POST } = await import('@/app/api/sales/expire-reservations/route');
    const before = Date.now();
    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(RESERVATIONS_RESULT);
    expect(notifyStale).toHaveBeenCalledTimes(1);
    const input = notifyStale.mock.calls[0][0];
    expect(input.staleAfterMs).toBe(24 * HOUR);
    expect(input.now).toBeGreaterThanOrEqual(before);
    expect(input.now).toBeLessThanOrEqual(Date.now());
    logSpy.mockRestore();
  });

  it('when the stale alerts throw, the body and the 200 are the same as without the failure', async () => {
    const logSpy = spyOn(console, 'log').mockImplementation(() => {});
    const errorSpy = spyOn(console, 'error').mockImplementation(() => {});
    notifyStale.mockImplementation(async () => {
      throw new Error('cash registers down');
    });

    const { POST } = await import('@/app/api/sales/expire-reservations/route');
    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(RESERVATIONS_RESULT);
    expect(errorSpy).toHaveBeenCalled();
    logSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it('when the reservations job itself fails, the answer is still the 500 it always was', async () => {
    const errorSpy = spyOn(console, 'error').mockImplementation(() => {});
    expireReservationsService.mockImplementationOnce(async () => {
      throw new Error('boom');
    });

    const { POST } = await import('@/app/api/sales/expire-reservations/route');
    const response = await POST(request());

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Internal server error' });
    expect(notifyStale).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});

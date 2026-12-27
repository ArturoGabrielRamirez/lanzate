/**
 * clearOfflineData Tests (minimal version of stage 2b)
 *
 * It asks the service worker for `CLEAR_DOCS`. `null` from the sender (no worker, no answer, error, or
 * `shouldSend` said no) is a failed step; the default is `keepQueue: true`; it never throws.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

const sendServiceWorkerMessage = mock(async (_message: unknown, _options?: unknown): Promise<unknown> => ({}));

mock.module('@/features/offline/utils/send-service-worker-message', () => ({ sendServiceWorkerMessage }));

const { clearOfflineData } = await import('@/features/offline/services/clear-offline-data');

beforeEach(() => {
  sendServiceWorkerMessage.mockReset();
  sendServiceWorkerMessage.mockImplementation(async () => ({}));
});

describe('clearOfflineData', () => {
  it('without parameters it is keepQueue: true and sends CLEAR_DOCS', async () => {
    const result = await clearOfflineData();

    expect(result).toEqual({ keepQueue: true, failedSteps: [] });
    expect(sendServiceWorkerMessage).toHaveBeenCalledTimes(1);
    expect(sendServiceWorkerMessage.mock.calls[0][0]).toEqual({ type: 'CLEAR_DOCS' });
  });

  it('keepQueue is reported as given', async () => {
    expect((await clearOfflineData({ keepQueue: false })).keepQueue).toBe(false);
    expect((await clearOfflineData({ keepQueue: true })).keepQueue).toBe(true);
    expect((await clearOfflineData({})).keepQueue).toBe(true);
  });

  it('null from the sender counts as a failed step (also when there is simply no worker)', async () => {
    sendServiceWorkerMessage.mockImplementation(async () => null);

    expect(await clearOfflineData()).toEqual({ keepQueue: true, failedSteps: ['CLEAR_DOCS'] });
  });

  it('a sender that throws is a failed step with a warning, and clearOfflineData does not throw', async () => {
    const warn = mock(() => {});
    const original = console.warn;

    console.warn = warn;
    sendServiceWorkerMessage.mockImplementation(async () => {
      throw new Error('boom');
    });

    try {
      expect(await clearOfflineData({ keepQueue: false })).toEqual({ keepQueue: false, failedSteps: ['CLEAR_DOCS'] });
    } finally {
      console.warn = original;
    }

    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('shouldSend is handed to the sender', async () => {
    const shouldSend = () => false;

    await clearOfflineData({ shouldSend });

    expect((sendServiceWorkerMessage.mock.calls[0][1] as { shouldSend: unknown }).shouldSend).toBe(shouldSend);
  });
});

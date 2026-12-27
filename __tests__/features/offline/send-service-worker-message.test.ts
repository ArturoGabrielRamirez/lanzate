/**
 * sendServiceWorkerMessage Tests
 *
 * `navigator.serviceWorker` is replaced by a fake: no registration answers `null` right away (it never waits on
 * `ready`, which would hang), `shouldSend` is checked right before posting, and the answer comes through the port.
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

import { sendServiceWorkerMessage } from '@/features/offline/utils/send-service-worker-message';

interface FakeWorker {
  posted: unknown[];
  postMessage(message: unknown, ports: MessagePort[]): void;
}

function makeWorker(answer: unknown): FakeWorker {
  const worker: FakeWorker = {
    posted: [],
    postMessage(message, ports) {
      worker.posted.push(message);
      ports[0].postMessage(answer);
    },
  };

  return worker;
}

const original = Object.getOwnPropertyDescriptor(window.navigator, 'serviceWorker');
let readyCalls = 0;

function installServiceWorker(options: { registration: boolean; active: FakeWorker | null }) {
  readyCalls = 0;
  Object.defineProperty(window.navigator, 'serviceWorker', {
    configurable: true,
    value: {
      getRegistration: async () => (options.registration ? {} : undefined),
      get ready() {
        readyCalls += 1;

        return Promise.resolve({ active: options.active });
      },
    },
  });
}

beforeEach(() => {
  readyCalls = 0;
});

afterEach(() => {
  if (original) {
    Object.defineProperty(window.navigator, 'serviceWorker', original);
  } else {
    delete (window.navigator as unknown as Record<string, unknown>).serviceWorker;
  }
});

describe('sendServiceWorkerMessage', () => {
  it('the browser has no service workers: null', async () => {
    delete (window.navigator as unknown as Record<string, unknown>).serviceWorker;

    expect(await sendServiceWorkerMessage({ type: 'CLEAR_DOCS' })).toBeNull();
  });

  it('no registration: null, without ever waiting on `ready`', async () => {
    installServiceWorker({ registration: false, active: makeWorker({}) });

    expect(await sendServiceWorkerMessage({ type: 'CLEAR_DOCS' })).toBeNull();
    expect(readyCalls).toBe(0);
  });

  it('registered but no active worker: null', async () => {
    installServiceWorker({ registration: true, active: null });

    expect(await sendServiceWorkerMessage({ type: 'CLEAR_DOCS' })).toBeNull();
  });

  it('shouldSend false: nothing is posted and the answer is null', async () => {
    const worker = makeWorker({});

    installServiceWorker({ registration: true, active: worker });

    expect(await sendServiceWorkerMessage({ type: 'CLEAR_DOCS' }, { shouldSend: () => false })).toBeNull();
    expect(worker.posted).toHaveLength(0);
  });

  it('shouldSend true: the message is posted and the answer comes back', async () => {
    const worker = makeWorker({ saved: ['a'], skipped: [] });

    installServiceWorker({ registration: true, active: worker });

    const answer = await sendServiceWorkerMessage({ type: 'PRECACHE_DOCS', urls: ['/es/dashboard'] }, { shouldSend: () => true });

    expect(answer).toEqual({ saved: ['a'], skipped: [] });
    expect(worker.posted).toEqual([{ type: 'PRECACHE_DOCS', urls: ['/es/dashboard'] }]);
  });

  it('without options it sends', async () => {
    const worker = makeWorker({});

    installServiceWorker({ registration: true, active: worker });

    expect(await sendServiceWorkerMessage({ type: 'CLEAR_DOCS' })).toEqual({});
    expect(worker.posted).toHaveLength(1);
  });

  it('shouldSend is evaluated after the wait for the worker (right before posting)', async () => {
    const worker = makeWorker({});
    const order: string[] = [];

    installServiceWorker({ registration: true, active: worker });

    await sendServiceWorkerMessage(
      { type: 'CLEAR_DOCS' },
      {
        shouldSend: () => {
          order.push(`shouldSend after ready=${readyCalls}`);

          return true;
        },
      },
    );

    expect(order).toEqual(['shouldSend after ready=1']);
  });

  it('a worker that answers { error: true } is reported as null', async () => {
    installServiceWorker({ registration: true, active: makeWorker({ error: true }) });

    expect(await sendServiceWorkerMessage({ type: 'GET_STATUS' })).toBeNull();
  });

  it('a throwing browser API is reported as null, not thrown', async () => {
    Object.defineProperty(window.navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistration: async () => {
          throw new Error('boom');
        },
      },
    });

    expect(await sendServiceWorkerMessage({ type: 'CLEAR_DOCS' })).toBeNull();
  });
});

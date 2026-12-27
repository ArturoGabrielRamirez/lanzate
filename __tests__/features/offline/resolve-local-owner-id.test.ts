/**
 * resolveLocalOwnerId / decideLocalOwnerId Tests (spec 4.7)
 *
 * Who is the person using the device, without needing a connection. The Supabase client and the saved session record
 * are fakes; the cookie is the real `document.cookie` of the test window and the cookie reader is the real one.
 * Covers: the pure decision matrix, the 3 s limit, a network error, the cookie of another account, and the
 * shortcut without a connection (cookie equal to `meta/session`, `getSession` is not even called).
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { OWNER_SESSION_TIMEOUT_MS } from '@/features/offline/constants/offline.constants';

type SessionAnswer = { data: { session: { user: { id: string } } | null }; error: unknown };

const getSession = mock(async (): Promise<SessionAnswer> => ({ data: { session: null }, error: null }));
const readSessionRecord = mock(async (): Promise<{ ownerId: string } | null> => null);
const createClient = mock(() => ({ auth: { getSession } }));

mock.module('@/lib/supabase/client', () => ({ createClient }));
mock.module('@/features/offline/data/offline-snapshots.data', () => ({ readSessionRecord }));

const { decideLocalOwnerId, resolveLocalOwnerId } = await import('@/features/offline/utils/resolve-local-owner-id');

const originalOnLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');

function setOnLine(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value });
}

function cookieFor(userId: string): string {
  return `sb-proj-auth-token=base64-${Buffer.from(JSON.stringify({ user: { id: userId } })).toString('base64url')}`;
}

function setSessionCookie(userId: string | null) {
  document.cookie = 'sb-proj-auth-token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';

  if (userId) {
    document.cookie = `${cookieFor(userId)}; path=/`;
  }
}

function networkError() {
  return Object.assign(new Error('fetch failed'), { name: 'AuthRetryableFetchError', status: 0 });
}

beforeEach(() => {
  getSession.mockReset();
  readSessionRecord.mockReset();
  createClient.mockClear();
  getSession.mockImplementation(async () => ({ data: { session: null }, error: null }));
  readSessionRecord.mockImplementation(async () => null);
  setOnLine(true);
  setSessionCookie(null);
});

afterEach(() => {
  setSessionCookie(null);

  if (originalOnLine) {
    Object.defineProperty(window.navigator, 'onLine', originalOnLine);
  }
});

describe('decideLocalOwnerId (pure matrix)', () => {
  const base = { sessionUserId: null, timedOut: false, networkError: false, onLine: true, cookieUserId: 'u1', recordOwnerId: 'u1' };

  it('a valid session always wins, whatever the rest says', () => {
    expect(decideLocalOwnerId({ ...base, sessionUserId: 'session-user', cookieUserId: 'other', recordOwnerId: 'another' })).toBe('session-user');
    expect(decideLocalOwnerId({ ...base, sessionUserId: 'session-user', cookieUserId: null, recordOwnerId: null })).toBe('session-user');
  });

  it('no session and a connection that answered: null (signed out does not inherit the saved identity)', () => {
    expect(decideLocalOwnerId(base)).toBeNull();
  });

  it('no session, cookie equal to the record, and each way of "no connection": the record owner', () => {
    expect(decideLocalOwnerId({ ...base, onLine: false })).toBe('u1');
    expect(decideLocalOwnerId({ ...base, timedOut: true })).toBe('u1');
    expect(decideLocalOwnerId({ ...base, networkError: true })).toBe('u1');
  });

  it('the cookie of another account does not inherit the record, in every way of "no connection"', () => {
    for (const patch of [{ onLine: false }, { timedOut: true }, { networkError: true }]) {
      expect(decideLocalOwnerId({ ...base, ...patch, cookieUserId: 'u2' })).toBeNull();
    }
  });

  it('no cookie (local sign-out), no record, or neither: null even without connection', () => {
    expect(decideLocalOwnerId({ ...base, onLine: false, cookieUserId: null })).toBeNull();
    expect(decideLocalOwnerId({ ...base, onLine: false, recordOwnerId: null })).toBeNull();
    expect(decideLocalOwnerId({ ...base, onLine: false, cookieUserId: null, recordOwnerId: null })).toBeNull();
  });
});

describe('resolveLocalOwnerId with a connection', () => {
  it('valid session: its user, no latency, and neither the cookie nor the record are consulted', async () => {
    getSession.mockImplementation(async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }));

    const started = Date.now();

    expect(await resolveLocalOwnerId()).toBe('u1');
    expect(Date.now() - started).toBeLessThan(500);
    expect(readSessionRecord).not.toHaveBeenCalled();
  });

  it('no session and the server answered: null, even with a cookie and a record of the same account', async () => {
    setSessionCookie('u1');
    readSessionRecord.mockImplementation(async () => ({ ownerId: 'u1' }));

    expect(await resolveLocalOwnerId()).toBeNull();
  });

  it('a retryable network error in `error` with a cookie equal to the record: the record owner', async () => {
    setSessionCookie('u1');
    readSessionRecord.mockImplementation(async () => ({ ownerId: 'u1' }));
    getSession.mockImplementation(async () => ({ data: { session: null }, error: networkError() }));

    expect(await resolveLocalOwnerId()).toBe('u1');
  });

  it('a rejected getSession with status 0 counts as network error', async () => {
    setSessionCookie('u1');
    readSessionRecord.mockImplementation(async () => ({ ownerId: 'u1' }));
    getSession.mockImplementation(async () => {
      throw Object.assign(new Error('x'), { status: 0 });
    });

    expect(await resolveLocalOwnerId()).toBe('u1');
  });

  it('a network error with the cookie of ANOTHER account than the record: null', async () => {
    setSessionCookie('u2');
    readSessionRecord.mockImplementation(async () => ({ ownerId: 'u1' }));
    getSession.mockImplementation(async () => ({ data: { session: null }, error: networkError() }));

    expect(await resolveLocalOwnerId()).toBeNull();
  });

  it('an auth error that is not a network one (invalid token) does not inherit the record', async () => {
    setSessionCookie('u1');
    readSessionRecord.mockImplementation(async () => ({ ownerId: 'u1' }));
    getSession.mockImplementation(async () => ({ data: { session: null }, error: Object.assign(new Error('bad'), { name: 'AuthApiError', status: 400 }) }));

    expect(await resolveLocalOwnerId()).toBeNull();
  });

  it('a getSession that never answers is cut at the 3 s limit: cookie equal to the record gives the record owner', async () => {
    setSessionCookie('u1');
    readSessionRecord.mockImplementation(async () => ({ ownerId: 'u1' }));
    getSession.mockImplementation(() => new Promise<SessionAnswer>(() => {}));

    const started = Date.now();

    expect(await resolveLocalOwnerId()).toBe('u1');

    const elapsed = Date.now() - started;

    expect(elapsed).toBeGreaterThanOrEqual(OWNER_SESSION_TIMEOUT_MS - 100);
    expect(elapsed).toBeLessThan(OWNER_SESSION_TIMEOUT_MS + 1500);
  });

  it('a getSession that never answers, with no record yet (first time): null', async () => {
    setSessionCookie('u1');
    getSession.mockImplementation(() => new Promise<SessionAnswer>(() => {}));

    expect(await resolveLocalOwnerId()).toBeNull();
  });

  it('the record is only read when there is a cookie', async () => {
    await resolveLocalOwnerId();

    expect(readSessionRecord).not.toHaveBeenCalled();
  });

  it('never throws: a client that cannot be created, or a rejection that is not an error, give null', async () => {
    createClient.mockImplementationOnce(() => {
      throw new Error('no env');
    });
    expect(await resolveLocalOwnerId()).toBeNull();

    getSession.mockImplementation(async () => {
      throw 'plain string';
    });
    expect(await resolveLocalOwnerId()).toBeNull();
  });
});

describe('resolveLocalOwnerId without a connection (navigator.onLine false)', () => {
  beforeEach(() => setOnLine(false));

  it('cookie equal to meta/session: the record owner, without calling getSession (which would hang renewing the token)', async () => {
    setSessionCookie('u1');
    readSessionRecord.mockImplementation(async () => ({ ownerId: 'u1' }));

    expect(await resolveLocalOwnerId()).toBe('u1');
    expect(getSession).not.toHaveBeenCalled();
    expect(createClient).not.toHaveBeenCalled();
  });

  it('cookie of another account: does not inherit; falls to getSession and ends in null', async () => {
    setSessionCookie('u2');
    readSessionRecord.mockImplementation(async () => ({ ownerId: 'u1' }));

    expect(await resolveLocalOwnerId()).toBeNull();
    expect(getSession).toHaveBeenCalledTimes(1);
  });

  it('cookie but no record saved: falls to getSession and ends in null', async () => {
    setSessionCookie('u1');

    expect(await resolveLocalOwnerId()).toBeNull();
    expect(getSession).toHaveBeenCalledTimes(1);
  });

  it('expired or missing cookie (the browser does not send it): null, and the record is not even read', async () => {
    readSessionRecord.mockImplementation(async () => ({ ownerId: 'u1' }));

    expect(await resolveLocalOwnerId()).toBeNull();
    expect(readSessionRecord).not.toHaveBeenCalled();
  });

  it('cookie of another account but getSession still has a valid session (local storage): that session wins', async () => {
    setSessionCookie('u2');
    readSessionRecord.mockImplementation(async () => ({ ownerId: 'u1' }));
    getSession.mockImplementation(async () => ({ data: { session: { user: { id: 'u2' } } }, error: null }));

    expect(await resolveLocalOwnerId()).toBe('u2');
  });

  it('a record read that fails does not throw: null', async () => {
    setSessionCookie('u1');
    readSessionRecord.mockImplementation(async () => {
      throw new Error('idb');
    });

    expect(await resolveLocalOwnerId()).toBeNull();
  });
});

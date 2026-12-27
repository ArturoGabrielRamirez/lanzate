/**
 * OfflineSessionWatcher Tests
 *
 * On mount, with no Supabase session cookie it asks `clearOfflineData` (which sends `CLEAR_DOCS`) without
 * consulting anything else; with a cookie it does nothing. The `shouldSend` it hands over looks at the cookie again
 * (a quick sign-in between mounting and posting must not lose the pages the bootstrap just saved).
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, render } from '@/__tests__/helpers/render-with-intl';

const clearOfflineData = mock(async (_options?: { shouldSend?: () => boolean }) => ({ keepQueue: true, failedSteps: [] as string[] }));

mock.module('@/features/offline/services/clear-offline-data', () => ({ clearOfflineData }));

const { OfflineSessionWatcher } = await import('@/features/offline/components/offline-session-watcher');

function clearCookies() {
  for (const part of document.cookie.split(';')) {
    const name = part.split('=')[0].trim();

    if (name) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    }
  }
}

beforeEach(() => {
  clearOfflineData.mockClear();
  clearCookies();
});

afterEach(() => {
  cleanup();
  clearCookies();
});

describe('OfflineSessionWatcher', () => {
  it('renders nothing', () => {
    const { container } = render(<OfflineSessionWatcher />);

    expect(container.innerHTML).toBe('');
  });

  it('no session cookie: clears (CLEAR_DOCS) once, without conditions', () => {
    render(<OfflineSessionWatcher />);

    expect(clearOfflineData).toHaveBeenCalledTimes(1);
  });

  it('only unrelated cookies: clears', () => {
    document.cookie = 'theme=dark; path=/';
    render(<OfflineSessionWatcher />);

    expect(clearOfflineData).toHaveBeenCalledTimes(1);
  });

  it('the code-verifier cookie is not a session: clears', () => {
    document.cookie = 'sb-abc-auth-token-code-verifier=zzz; path=/';
    render(<OfflineSessionWatcher />);

    expect(clearOfflineData).toHaveBeenCalledTimes(1);
  });

  it('a session cookie: does nothing', () => {
    document.cookie = 'sb-abc-auth-token=base64-xyz; path=/';
    render(<OfflineSessionWatcher />);

    expect(clearOfflineData).not.toHaveBeenCalled();
  });

  it('a fragmented session cookie: does nothing', () => {
    document.cookie = 'sb-abc-auth-token.0=aaa; path=/';
    render(<OfflineSessionWatcher />);

    expect(clearOfflineData).not.toHaveBeenCalled();
  });

  it('the cookie appears before the message is sent: shouldSend says no', () => {
    render(<OfflineSessionWatcher />);

    const shouldSend = clearOfflineData.mock.calls[0][0]?.shouldSend;

    expect(shouldSend).toBeDefined();
    expect(shouldSend?.()).toBe(true);

    document.cookie = 'sb-abc-auth-token=base64-xyz; path=/';

    expect(shouldSend?.()).toBe(false);
  });
});

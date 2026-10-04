/**
 * Expiry Redirect Page Tests
 *
 * Verifies that the old /products/expiry route calls redirect() with the
 * correct /operations/expiry target URL.
 */

import { describe, it, expect, mock } from 'bun:test';

const redirectMock = mock();

mock.module('next/navigation', () => ({
  redirect: redirectMock,
  notFound: mock(),
}));

describe('ExpiryRedirectPage', () => {
  it('calls redirect with the correct /operations/expiry URL', async () => {
    redirectMock.mockClear();

    const { default: ExpiryRedirectPage } = await import(
      '@/app/[locale]/(private)/stores/[subdomain]/products/expiry/page'
    );

    try {
      await ExpiryRedirectPage({
        params: Promise.resolve({ locale: 'es', subdomain: 'mystore' }),
      });
    } catch {
      // redirect() throws in some implementations — ignore
    }

    expect(redirectMock).toHaveBeenCalledTimes(1);
    const callArg = (redirectMock.mock.calls[0] as unknown[])[0] as string;
    expect(callArg).toBe('/es/stores/mystore/operations/expiry');
  });
});

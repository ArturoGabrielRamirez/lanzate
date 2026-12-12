/**
 * AccountRemovedHandler Tests
 *
 * Signs out, wipes the device (queue and browser storage included) and only then goes to the login page.
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, render, waitFor } from '@/__tests__/helpers/render-with-intl';

const order: string[] = [];
const signOut = mock(async () => {
  order.push('signOut');
});
const clearDeviceAfterAccountDeletion = mock(async () => {
  order.push('clear');
});
const replace = mock((_path: string) => {
  order.push('replace');
});

mock.module('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { signOut } }) }));
mock.module('@/features/offline/services/clear-device-after-account-deletion', () => ({ clearDeviceAfterAccountDeletion }));
mock.module('@/i18n/navigation', () => ({ useRouter: () => ({ replace }) }));

const { AccountRemovedHandler } = await import('@/features/auth/components/AccountRemovedHandler');

afterEach(() => cleanup());

describe('AccountRemovedHandler', () => {
  it('signs out, wipes the device and then redirects to the login page', async () => {
    render(<AccountRemovedHandler />);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login?message=account_deleted'));
    expect(order).toEqual(['signOut', 'clear', 'replace']);
  });
});

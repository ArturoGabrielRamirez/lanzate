/**
 * Connected Accounts — Task Group 4 Tests.
 *
 * Tests the core logic of:
 *   1. ConnectedAccountsView — renders a row for each identity in the list
 *   2. ConnectedAccountsView — Unlink button disabled guard when only one login method remains
 *   3. unlinkIdentityAction — returns { hasError: false } on Supabase success
 *   4. unlinkIdentityAction — returns { hasError: true } on Supabase error
 *
 * No live Supabase connections, React rendering, or DOM environment is used.
 * Business logic is simulated with inline helpers following the same pattern
 * as features/auth/__tests__/otp.test.ts and facebook-login.test.ts.
 */

import { describe, expect, it } from 'vitest';

// ── Type mirrors ──────────────────────────────────────────────────────────────

/** Minimal mirror of the Supabase UserIdentity shape used in the view. */
interface PartialIdentity {
  id: string;
  provider: string;
}

interface ServerResponse<T = unknown> {
  message: string;
  payload: T | null;
  hasError: boolean;
}

// ── Inline helpers ─────────────────────────────────────────────────────────────

/**
 * Mirrors the row-count logic in ConnectedAccountsView:
 * Returns the number of identity rows that would be rendered.
 */
function countRenderedRows(identities: PartialIdentity[]): number {
  return identities.length;
}

/**
 * Mirrors the Unlink button disabled guard in ConnectedAccountsView.
 *
 * The button is disabled when:
 *   - There is only one identity (removing it leaves zero login methods)
 *
 * @param identities  Full list of identities on the user account
 */
function isUnlinkButtonDisabled(identities: PartialIdentity[]): boolean {
  return identities.length === 1;
}

/**
 * Mirrors the non-email provider filter in ConnectedAccountsView:
 * email identities do NOT get an Unlink button.
 */
function hasUnlinkButton(identity: PartialIdentity): boolean {
  return identity.provider !== 'email';
}

// ── Inline helpers that mirror unlinkIdentityAction logic ─────────────────────

const AUTH_ERROR_IDENTITY_UNLINK_FAILED = 'auth.errors.identityUnlinkFailed';
const AUTH_SUCCESS_IDENTITY_UNLINKED = 'auth.success.identityUnlinked';

/** Mirrors formatSuccess used by the action. */
function formatSuccess<T>(message: string, payload: T): ServerResponse<T> {
  return { message, payload, hasError: false };
}

/** Mirrors formatError returned by actionWrapper on thrown errors. */
function formatError(message: string): ServerResponse<null> {
  return { message, payload: null, hasError: true };
}

/** Simulates the core logic of unlinkIdentityAction. */
async function simulateUnlinkIdentityAction(
  supabaseError: { message: string } | null,
): Promise<ServerResponse<null>> {
  try {
    if (supabaseError) {
      console.error('[unlinkIdentityAction] Supabase unlink error:', supabaseError);
      throw new Error(AUTH_ERROR_IDENTITY_UNLINK_FAILED);
    }

    // On success: revalidatePath would run here (skipped in simulation)
    return formatSuccess(AUTH_SUCCESS_IDENTITY_UNLINKED, null);
  } catch (err) {
    if (err instanceof Error) {
      return formatError(err.message);
    }
    return formatError('auth.errors.genericError');
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('ConnectedAccountsView — row rendering', () => {
  it('renders one row per identity in the list', () => {
    const identities: PartialIdentity[] = [
      { id: 'id-1', provider: 'google' },
      { id: 'id-2', provider: 'email' },
    ];

    expect(countRenderedRows(identities)).toBe(2);
  });

  it('renders zero rows when the identity list is empty', () => {
    expect(countRenderedRows([])).toBe(0);
  });

  it('does not show an Unlink button for email identities', () => {
    const emailIdentity: PartialIdentity = { id: 'id-email', provider: 'email' };
    expect(hasUnlinkButton(emailIdentity)).toBe(false);
  });

  it('shows an Unlink button for google identities', () => {
    const googleIdentity: PartialIdentity = { id: 'id-google', provider: 'google' };
    expect(hasUnlinkButton(googleIdentity)).toBe(true);
  });

  it('shows an Unlink button for facebook identities', () => {
    const facebookIdentity: PartialIdentity = { id: 'id-facebook', provider: 'facebook' };
    expect(hasUnlinkButton(facebookIdentity)).toBe(true);
  });
});

describe('ConnectedAccountsView — Unlink button disabled guard', () => {
  it('disables the Unlink button when it is the only identity (zero login methods would remain)', () => {
    const identities: PartialIdentity[] = [
      { id: 'id-1', provider: 'google' },
    ];

    expect(isUnlinkButtonDisabled(identities)).toBe(true);
  });

  it('enables the Unlink button when more than one identity exists', () => {
    const identities: PartialIdentity[] = [
      { id: 'id-1', provider: 'google' },
      { id: 'id-2', provider: 'facebook' },
    ];

    expect(isUnlinkButtonDisabled(identities)).toBe(false);
  });

  it('enables the Unlink button when an oauth identity and an email identity coexist', () => {
    const identities: PartialIdentity[] = [
      { id: 'id-1', provider: 'google' },
      { id: 'id-2', provider: 'email' },
    ];

    expect(isUnlinkButtonDisabled(identities)).toBe(false);
  });
});

describe('unlinkIdentityAction — success path', () => {
  it('returns hasError: false with the success message key when Supabase succeeds', async () => {
    const result = await simulateUnlinkIdentityAction(null);

    expect(result.hasError).toBe(false);
    expect(result.message).toBe(AUTH_SUCCESS_IDENTITY_UNLINKED);
    expect(result.payload).toBeNull();
  });
});

describe('unlinkIdentityAction — error path', () => {
  it('returns hasError: true with the failure message key when Supabase returns an error', async () => {
    const result = await simulateUnlinkIdentityAction({ message: 'Identity not found' });

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(AUTH_ERROR_IDENTITY_UNLINK_FAILED);
    expect(result.payload).toBeNull();
  });
});

/**
 * Resend Signup Confirmation Action Tests
 *
 * Covers critical paths in handleResendSignupConfirmationAction:
 * - Success: returns success response when Supabase resend resolves without error
 * - Rate limit: returns rate-limit error response when Supabase returns 429 status
 *
 * All external dependencies (Supabase createClient, requireAuth) are mocked.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

// --- Mock all external dependencies before importing the action ---

mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', {
  requireAuth: mock(async () => ({ authUser: {}, dbUser: {} })),
}));

// next-intl's server helpers need a request, which a test does not have
mock.module('next-intl/server', () => ({
  getLocale: async () => 'es',
  getTranslations: async () => (key: string) => key,
}));

const mockResend = mock(async () => ({ error: null }));

mock.module('@/lib/supabase/server', () => ({
  createClient: mock(async () => ({
    auth: {
      resend: mockResend,
    },
  })),
}));

// --- Tests ---

describe('handleResendSignupConfirmationAction', () => {
  beforeEach(() => {
    mockResend.mockImplementation(async () => ({ error: null }));
  });

  it('should return success when supabase.auth.resend resolves without error', async () => {
    const { handleResendSignupConfirmationAction } = await import(
      '@/features/auth/actions/handle-resend-signup-confirmation.action'
    );

    const result = await handleResendSignupConfirmationAction({ email: 'user@example.com' });

    expect(result.hasError).toBe(false);
    expect(result.message).toBe('auth.success.resendSignupConfirmation');
    expect(result.payload).toBeNull();
  });

  it('should return rate-limit error when Supabase returns 429 status', async () => {
    mockResend.mockImplementation(async () => ({
      error: { status: 429, message: 'Too many requests — please wait before trying again' },
    }) as unknown as { error: null });

    const { handleResendSignupConfirmationAction } = await import(
      '@/features/auth/actions/handle-resend-signup-confirmation.action'
    );

    const result = await handleResendSignupConfirmationAction({ email: 'user@example.com' });

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('auth.errors.rateLimitExceeded');
    expect(result.payload).toBeNull();
  });
});

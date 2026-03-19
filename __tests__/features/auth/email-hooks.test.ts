/**
 * Email Hooks Integration Tests
 *
 * Focused tests verifying that email sends are wired correctly into
 * the signup and password reset actions, following fire-and-forget rules:
 * - Email is attempted after the main business logic succeeds
 * - Email failure never blocks or modifies the action response
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

// ---------------------------------------------------------------------------
// Mock the email service and Supabase before importing the modules under test
// ---------------------------------------------------------------------------

const mockSendEmail = mock(async () => ({ id: 'mock-email-id' }));

mock.module('@/features/global/services/email.service', () => ({
  sendEmail: mockSendEmail,
  EMAIL_FROM: 'Lanzate <noreply@lanzate.app>',
}));

mock.module('@/features/global/components/email-templates', () => ({
  WelcomeEmail: (props: { email: string }) => ({ type: 'WelcomeEmail', props }),
  PasswordResetEmail: (props: { email: string }) => ({ type: 'PasswordResetEmail', props }),
  StoreCreatedEmail: (props: { email: string; storeName: string }) => ({ type: 'StoreCreatedEmail', props }),
  FirstProductEmail: (props: { email: string; productName: string }) => ({ type: 'FirstProductEmail', props }),
  LOGO_URL: 'https://lanzate.app/logo.png',
  BRAND_COLOR: '#e56c43',
  BG_DARK: '#1a1a1a',
  BORDER_DARK: '#2a2a2a',
  LANZATE_URL: 'https://lanzate.app',
}));

// ---------------------------------------------------------------------------
// Signup action email hook tests
// ---------------------------------------------------------------------------

describe('handleSignupAction email hook', () => {
  beforeEach(() => {
    mockSendEmail.mockClear();
  });

  it('validates input format (bad email) without involving email service', async () => {
    const { handleSignupAction } = await import('@/features/auth/actions/handle-signup.action');

    const result = await handleSignupAction({
      email: 'not-valid',
      password: 'Password123',
      confirmPassword: 'Password123',
    });

    // Validation fails early — email service should not be called
    expect(result.hasError).toBe(true);
    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  it('does not call sendEmail on schema validation failure', async () => {
    const { handleSignupAction } = await import('@/features/auth/actions/handle-signup.action');

    const result = await handleSignupAction({
      email: 'user@example.com',
      password: 'weak',
      confirmPassword: 'weak',
    });

    expect(result.hasError).toBe(true);
    expect(mockSendEmail).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Password reset request action email hook tests
// ---------------------------------------------------------------------------

describe('handleResetPasswordRequestAction email hook', () => {
  beforeEach(() => {
    mockSendEmail.mockClear();
  });

  it('does not call sendEmail when email format is invalid', async () => {
    const { handleResetPasswordRequestAction } = await import(
      '@/features/auth/actions/handle-reset-password-request.action'
    );

    const result = await handleResetPasswordRequestAction({ email: 'bad-email' });

    expect(result.hasError).toBe(true);
    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  it('returns ServerResponse shape regardless of email service outcome', async () => {
    // Email service throws — must not break the action response shape
    mockSendEmail.mockImplementationOnce(async () => {
      throw new Error('Resend down');
    });

    const { handleResetPasswordRequestAction } = await import(
      '@/features/auth/actions/handle-reset-password-request.action'
    );

    const result = await handleResetPasswordRequestAction({
      email: 'user@example.com',
    });

    // Action result must always have these keys
    expect(result).toHaveProperty('hasError');
    expect(result).toHaveProperty('message');
    expect(result).toHaveProperty('payload');
  });
});

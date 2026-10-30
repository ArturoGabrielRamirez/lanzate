/**
 * LoginForm Component Tests
 *
 * Focused tests for LoginForm resend-confirmation conditional UI:
 * - Resend button is not rendered on initial render (showResend starts as false)
 * - Resend button appears after login returns email_not_confirmed error
 *
 * All external dependencies are mocked for isolation.
 */

import userEvent from '@testing-library/user-event';
import { describe, it, expect, mock, beforeEach } from 'bun:test';

// ---------------------------------------------------------------------------
// Capture mock references so per-test overrides are possible
// ---------------------------------------------------------------------------

const mockHandleLoginAction = mock(async () => ({
  hasError: false,
  message: 'auth.success.login',
  payload: null,
}));

// --- Mock all external dependencies before importing the component ---

mock.module('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}));

mock.module('@/i18n/navigation', () => ({
  useRouter: () => ({ push: mock(() => {}), replace: mock(() => {}), refresh: mock(() => {}) }),
}));

mock.module('sonner', () => ({
  toast: {
    success: mock(() => {}),
    error: mock(() => {}),
    promise: mock(async (_promise: unknown, _options: unknown) => {}),
  },
}));

mock.module('@/features/auth/actions/handle-login.action', () => ({
  handleLoginAction: mockHandleLoginAction,
}));

mock.module('@/features/auth/actions/handle-resend-signup-confirmation.action', () => ({
  handleResendSignupConfirmationAction: mock(async () => ({
    hasError: false,
    message: 'auth.success.resendSignupConfirmation',
    payload: null,
  })),
}));

// --- Tests ---

import { render, waitFor } from '@/__tests__/helpers/render-with-intl';
import { LoginForm } from '@/features/auth/components/LoginForm';

describe('LoginForm', () => {
  beforeEach(() => {
    // Reset to default success behaviour between tests
    mockHandleLoginAction.mockImplementation(async () => ({
      hasError: false,
      message: 'auth.success.login',
      payload: null,
    }));
  });

  it('should not render the resend confirmation button on initial render', () => {
    // Use container-bound queryByText to avoid relying on global document.body via screen
    const { queryByText } = render(<LoginForm />);

    // The resend button is only shown when showResend=true (after email_not_confirmed error).
    // On initial render showResend=false, so the translated button label must not appear.
    const resendButton = queryByText('auth.login.resendConfirmation.button');
    expect(resendButton).toBeNull();
  });

  it('should render the resend button after login returns email_not_confirmed error', async () => {
    const user = userEvent.setup();

    // Override for this test only — returns the email_not_confirmed error key
    mockHandleLoginAction.mockImplementationOnce(async () => ({
      hasError: true,
      message: 'auth.errors.emailNotConfirmed',
      payload: null,
    }));

    const { container, queryByText } = render(<LoginForm />);

    const emailInput = container.querySelector('input[type="email"]')!;
    const passwordInput = container.querySelector('input[type="password"]')!;

    // userEvent.type fires proper key events that react-hook-form's register picks up
    await user.type(emailInput, 'user@example.com');
    await user.type(passwordInput, 'Password123');
    await user.click(container.querySelector('button[type="submit"]')!);

    // After the action resolves with email_not_confirmed, showResend becomes true
    await waitFor(() => {
      expect(queryByText('auth.login.resendConfirmation.button')).not.toBeNull();
    }, { timeout: 5000 });
  });
});

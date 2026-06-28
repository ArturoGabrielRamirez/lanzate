/**
 * LoginForm Component Tests
 *
 * Focused tests for LoginForm resend-confirmation conditional UI:
 * - Resend button is not rendered on initial render (showResend starts as false)
 *
 * All external dependencies are mocked for isolation.
 */

import { render } from '@testing-library/react';
import { describe, it, expect, mock } from 'bun:test';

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
  handleLoginAction: mock(async () => ({
    hasError: false,
    message: 'auth.success.login',
    payload: null,
  })),
}));

mock.module('@/features/auth/actions/handle-resend-signup-confirmation.action', () => ({
  handleResendSignupConfirmationAction: mock(async () => ({
    hasError: false,
    message: 'auth.success.resendSignupConfirmation',
    payload: null,
  })),
}));

// --- Tests ---

import { LoginForm } from '@/features/auth/components/LoginForm';

describe('LoginForm', () => {
  it('should not render the resend confirmation button on initial render', () => {
    // Use container-bound queryByText to avoid relying on global document.body via screen
    const { queryByText } = render(<LoginForm />);

    // The resend button is only shown when showResend=true (after email_not_confirmed error).
    // On initial render showResend=false, so the translated button label must not appear.
    const resendButton = queryByText('auth.login.resendConfirmation.button');
    expect(resendButton).toBeNull();
  });
});

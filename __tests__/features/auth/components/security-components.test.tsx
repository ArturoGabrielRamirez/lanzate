/**
 * Security Components Tests
 *
 * Verifies that SecurityPageView renders the correct form based on the
 * hasPasswordIdentity prop, and that ChangePasswordForm renders three fields.
 */

import { render } from '@testing-library/react';
import { describe, it, expect, mock } from 'bun:test';
import React from 'react';

import { SecurityPageView } from '@/features/auth/components/SecurityPageView';

// Mock next/navigation (required for Next.js App Router components)
mock.module('next/navigation', () => ({
  useRouter: () => ({
    push: mock(() => {}),
    refresh: mock(() => {}),
  }),
  usePathname: () => '/profile/password',
}));

// Mock @/i18n/navigation to avoid "invariant expected app router to be mounted" errors
// The Form component uses useRouter from this module
mock.module('@/i18n/navigation', () => ({
  useRouter: () => ({
    push: mock(() => {}),
    refresh: mock(() => {}),
  }),
  usePathname: () => '/profile/password',
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) =>
    React.createElement('a', { href, className }, children),
  redirect: mock(() => {}),
}));

// Mock next-intl translations
mock.module('next-intl', () => ({
  useTranslations: (_namespace: string) => (key: string) => {
    const translations: Record<string, string> = {
      'title': 'Security',
      'changePassword.description': 'Change your current password.',
      'setupPassword.description': 'Set up a password to log in with your email.',
      'fields.currentPassword.label': 'Current password',
      'fields.currentPassword.placeholder': 'Enter your current password',
      'fields.currentPassword.tooltip': 'Enter your current password',
      'fields.password.label': 'New password',
      'fields.password.placeholder': 'Minimum 8 characters',
      'fields.password.tooltip': 'Must contain uppercase and number',
      'fields.confirmPassword.label': 'Confirm new password',
      'fields.confirmPassword.placeholder': 'Confirm your new password',
      'fields.confirmPassword.tooltip': 'Must match the new password',
      'actions.submit': 'Change password',
      'messages.success': 'Password changed successfully',
      'messages.loading': 'Changing password...',
    };
    return translations[key] ?? key;
  },
}));

// Mock sonner toast
mock.module('sonner', () => ({
  toast: {
    promise: mock(() => {}),
    success: mock(() => {}),
    error: mock(() => {}),
    loading: mock(() => {}),
  },
}));

// Mock the server actions so they are not called during render
mock.module('@/features/auth/actions/handle-change-password.action', () => ({
  handleChangePasswordAction: async () => ({ hasError: false, message: '', payload: null }),
}));

mock.module('@/features/auth/actions/handle-setup-password.action', () => ({
  handleSetupPasswordAction: async () => ({ hasError: false, message: '', payload: null }),
}));

describe('SecurityPageView', () => {
  it('renders ChangePasswordForm when hasPasswordIdentity is true', () => {
    const { container } = render(<SecurityPageView hasPasswordIdentity={true} />);

    // ChangePasswordForm has three password inputs (currentPassword, password, confirmPassword)
    const passwordInputs = container.querySelectorAll('input[type="password"]');
    expect(passwordInputs.length).toBeGreaterThanOrEqual(3);
  });

  it('renders SetupPasswordForm when hasPasswordIdentity is false', () => {
    const { container } = render(<SecurityPageView hasPasswordIdentity={false} />);

    // SetupPasswordForm has only two password inputs (password, confirmPassword)
    const passwordInputs = container.querySelectorAll('input[type="password"]');
    expect(passwordInputs.length).toBeLessThan(3);
  });

  it('ChangePasswordForm renders three named input fields', () => {
    const { container } = render(<SecurityPageView hasPasswordIdentity={true} />);

    const currentPasswordInput = container.querySelector('input[name="currentPassword"]');
    const passwordInput = container.querySelector('input[name="password"]');
    const confirmPasswordInput = container.querySelector('input[name="confirmPassword"]');

    expect(currentPasswordInput).not.toBeNull();
    expect(passwordInput).not.toBeNull();
    expect(confirmPasswordInput).not.toBeNull();
  });
});

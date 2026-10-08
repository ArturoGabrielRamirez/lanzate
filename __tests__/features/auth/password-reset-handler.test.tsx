/**
 * Password Reset Handler Tests
 *
 * Focused tests for the PasswordResetHandler component:
 * - Hash fragment parsing
 * - Loading state on mount
 * - Error state when token is missing or invalid
 * - Success state once session is established
 * - OAuth-only user edge case
 */

import { render, waitFor } from '@testing-library/react';
import { describe, it, expect, mock, beforeEach } from 'bun:test';
import React from 'react';

// ---------------------------------------------------------------------------
// Mock dependencies
// ---------------------------------------------------------------------------

// Use `unknown` return type to avoid strict Supabase session type conflicts
const mockSetSession = mock(async (): Promise<unknown> => ({ error: null }));
const mockUseTranslations = mock((_namespace: string) => (key: string) => key);

mock.module('next-intl', () => ({
  useTranslations: mockUseTranslations,
}));

mock.module('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { setSession: mockSetSession },
  }),
}));

mock.module('@/i18n/navigation', () => ({
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) =>
    React.createElement('a', { href, className }, children),
}));

mock.module('@/features/global/components/typography/text/text', () => ({
  Text: ({ children, className }: { children: React.ReactNode; className?: string }) =>
    React.createElement('span', { className }, children),
}));

mock.module('@/features/auth/components/PasswordResetForm', () => ({
  PasswordResetForm: () =>
    React.createElement('div', { 'data-testid': 'password-reset-form' }, 'Password Reset Form'),
}));

// ---------------------------------------------------------------------------
// Helper to set window.location.hash before each test
// ---------------------------------------------------------------------------

function setHash(hash: string) {
  Object.defineProperty(window, 'location', {
    value: { hash: hash ? `#${hash}` : '' },
    writable: true,
    configurable: true,
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('PasswordResetHandler', () => {
  beforeEach(() => {
    mockSetSession.mockClear();
    setHash('');
  });

  it('renders without crashing', async () => {
    setHash('access_token=tok&refresh_token=rtok&type=recovery');
    mockSetSession.mockImplementationOnce(async () => ({ error: null }));

    const { PasswordResetHandler } = await import('@/features/auth/components/PasswordResetHandler');
    const { container } = render(React.createElement(PasswordResetHandler));

    expect(container).toBeDefined();
  });

  it('shows error state with request link when hash is empty', async () => {
    setHash('');

    const { PasswordResetHandler } = await import('@/features/auth/components/PasswordResetHandler');
    const { container } = render(React.createElement(PasswordResetHandler));

    await waitFor(() => {
      const alert = container.querySelector('[role="alert"]');
      expect(alert).not.toBeNull();
      // Request link should be present
      const link = container.querySelector('a[href="/reset-password"]');
      expect(link).not.toBeNull();
      // Should NOT render the password form
      const form = container.querySelector('[data-testid="password-reset-form"]');
      expect(form).toBeNull();
    });
  });

  it('shows error state when type is not recovery', async () => {
    setHash('access_token=tok&refresh_token=rtok&type=signup');

    const { PasswordResetHandler } = await import('@/features/auth/components/PasswordResetHandler');
    const { container } = render(React.createElement(PasswordResetHandler));

    await waitFor(() => {
      const form = container.querySelector('[data-testid="password-reset-form"]');
      expect(form).toBeNull();
      const alert = container.querySelector('[role="alert"]');
      expect(alert).not.toBeNull();
    });
  });

  it('renders PasswordResetForm once session is established successfully', async () => {
    setHash('access_token=validtok&refresh_token=validrtok&type=recovery');
    mockSetSession.mockImplementationOnce(async () => ({ error: null }));

    const { PasswordResetHandler } = await import('@/features/auth/components/PasswordResetHandler');
    const { container } = render(React.createElement(PasswordResetHandler));

    await waitFor(() => {
      const form = container.querySelector('[data-testid="password-reset-form"]');
      expect(form).not.toBeNull();
    });
  });

  it('shows error state when setSession returns an error', async () => {
    setHash('access_token=badtok&refresh_token=badrtok&type=recovery');
    // Cast through unknown to avoid strict Supabase type mismatch in test mock
    mockSetSession.mockImplementationOnce(async () => ({
      error: { message: 'expired session' },
    } as unknown));

    const { PasswordResetHandler } = await import('@/features/auth/components/PasswordResetHandler');
    const { container } = render(React.createElement(PasswordResetHandler));

    await waitFor(() => {
      const form = container.querySelector('[data-testid="password-reset-form"]');
      expect(form).toBeNull();
      const alert = container.querySelector('[role="alert"]');
      expect(alert).not.toBeNull();
    });
  });

  it('shows OAuth error without request link when hash contains error=access_denied', async () => {
    setHash('error=access_denied&error_description=provider+OAuth+error');

    const { PasswordResetHandler } = await import('@/features/auth/components/PasswordResetHandler');
    const { container } = render(React.createElement(PasswordResetHandler));

    await waitFor(() => {
      // setSession must not have been called for OAuth errors
      expect(mockSetSession).not.toHaveBeenCalled();
      const form = container.querySelector('[data-testid="password-reset-form"]');
      expect(form).toBeNull();
      const alert = container.querySelector('[role="alert"]');
      expect(alert).not.toBeNull();
      // No request link for OAuth error
      const link = container.querySelector('a[href="/reset-password"]');
      expect(link).toBeNull();
    });
  });
});

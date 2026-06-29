/**
 * EmailConfirmedHandler Tests
 *
 * Focused tests for the EmailConfirmedHandler component states:
 * - Error state when no message query param is present
 * - First state when message contains "other email"
 * - Complete state renders link to /profile/security/email
 */

import { render } from '@testing-library/react';
import { describe, it, expect, mock } from 'bun:test';
import React from 'react';

// ---------------------------------------------------------------------------
// Mock dependencies
// ---------------------------------------------------------------------------

// useSearchParams.get returns null by default (triggers error state)
const mockSearchParamsGet = mock((_key: string): string | null => null);

mock.module('next/navigation', () => ({
  useSearchParams: () => ({
    get: mockSearchParamsGet,
  }),
  useRouter: () => ({ push: mock(() => {}), refresh: mock(() => {}) }),
  usePathname: () => '/auth/email-confirmed',
}));

mock.module('next-intl', () => ({
  useTranslations: (_namespace: string) => (key: string) => key,
}));

mock.module('@/i18n/navigation', () => ({
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) =>
    React.createElement('a', { href, className }, children),
}));

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

import { EmailConfirmedHandler } from '@/features/auth/components/EmailConfirmedHandler';

describe('EmailConfirmedHandler', () => {
  it('renders error state when no message query param is present', () => {
    // mockSearchParamsGet returns null by default → message = "" → state = "error"
    const { container } = render(<EmailConfirmedHandler />);

    // Error state must expose role="alert" for screen readers
    const alert = container.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();

    // Destructive icon container uses bg-destructive/20 theme token
    const iconWrapper = container.querySelector('[class*="bg-destructive"]');
    expect(iconWrapper).not.toBeNull();
  });

  it('renders first state when message contains "other email"', () => {
    // Queue a one-time implementation: first call (message) returns the trigger string
    mockSearchParamsGet.mockImplementationOnce(() => 'other email confirmed');

    const { container } = render(<EmailConfirmedHandler />);

    // Primary icon container uses bg-primary/20 theme token
    const iconWrapper = container.querySelector('[class*="bg-primary"]');
    expect(iconWrapper).not.toBeNull();

    // Heading text matches the translation key returned by the mock
    const heading = container.querySelector('h2');
    expect(heading?.textContent).toBe('first.title');
  });

  it('renders complete state with a link to /profile/security/email', () => {
    // First call (message) returns a non-null string that is NOT "other email"
    // so the component enters the "complete" state
    mockSearchParamsGet.mockImplementationOnce(() => 'email change complete');

    const { container } = render(<EmailConfirmedHandler />);

    // Complete state icon wrapper uses bg-green-500/20
    const iconWrapper = container.querySelector('[class*="bg-green-500"]');
    expect(iconWrapper).not.toBeNull();

    // Complete state renders a link back to the email security page
    const profileLink = container.querySelector('a[href="/profile/security/email"]');
    expect(profileLink).not.toBeNull();
  });
});

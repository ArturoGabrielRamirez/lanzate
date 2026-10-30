/**
 * EmailConfirmedHandler Tests
 *
 * Focused tests for the EmailConfirmedHandler component states:
 * - Error state when no message query param is present
 * - First state when message contains "other email"
 * - Complete state renders link to /profile/email
 *
 * It renders with the real Spanish messages and the `message` query param passed through the
 * render helper, so nothing here mocks next/navigation, next-intl or the navigation Link.
 */

import { describe, it, expect } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { EmailConfirmedHandler } from '@/features/auth/components/EmailConfirmedHandler';
import messages from '@/messages/es.json';

const emailConfirmed = messages.auth.emailConfirmed;

describe('EmailConfirmedHandler', () => {
  it('renders error state when no message query param is present', () => {
    const { container } = render(<EmailConfirmedHandler />);

    // Error state must expose role="alert" for screen readers
    const alert = container.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();

    // Destructive icon container uses bg-destructive/20 theme token
    const iconWrapper = container.querySelector('[class*="bg-destructive"]');
    expect(iconWrapper).not.toBeNull();

    expect(container.textContent).toContain(emailConfirmed.error.title);
  });

  it('renders first state when message contains "other email"', () => {
    const { container } = render(<EmailConfirmedHandler />, {
      searchParams: new URLSearchParams({ message: 'other email confirmed' }),
    });

    // Primary icon container uses bg-primary/20 theme token
    const iconWrapper = container.querySelector('[class*="bg-primary"]');
    expect(iconWrapper).not.toBeNull();

    expect(container.textContent).toContain(emailConfirmed.first.title);
  });

  it('renders complete state with a link to /profile/email', () => {
    // A message that is NOT "other email" puts the component in the "complete" state
    const { container } = render(<EmailConfirmedHandler />, {
      searchParams: new URLSearchParams({ message: 'email change complete' }),
    });

    // Complete state icon wrapper uses bg-green-500/20
    const iconWrapper = container.querySelector('[class*="bg-green-500"]');
    expect(iconWrapper).not.toBeNull();

    // Complete state renders a link back to the email page (the navigation Link adds the locale)
    const profileLink = container.querySelector('a[href$="/profile/email"]');
    expect(profileLink).not.toBeNull();

    expect(container.textContent).toContain(emailConfirmed.complete.title);
  });
});

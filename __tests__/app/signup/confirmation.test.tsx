/**
 * Signup Confirmation Page Tests
 *
 * Focused tests for the signup confirmation page:
 * - Page renders a heading matching the `title` i18n key mock value
 * - Page renders a back-to-login link pointing to /login
 */

import { describe, it, expect, mock } from 'bun:test';
import React from 'react';

import { render } from '@/__tests__/helpers/render-with-intl';

// Mock next-intl/server with key→value lookup returning the key as value.
// getLocale is imported by the page's dependencies, so the mock has to export it too.
mock.module('next-intl/server', () => ({
  getTranslations: async (_namespace: string) => (key: string) => key,
  getLocale: async () => 'es',
}));

// Mock @/i18n/navigation Link to render as a plain anchor element
mock.module('@/i18n/navigation', () => ({
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) =>
    React.createElement('a', { href, className }, children),
  useRouter: () => ({ push: () => {} }),
}));

describe('SignupConfirmationPage', () => {
  it('renders a heading matching the title i18n key mock value', async () => {
    const { default: SignupConfirmationPage } = await import(
      '@/app/[locale]/(public)/signup/confirmation/page'
    );
    const element = await SignupConfirmationPage();
    const { container } = render(element as unknown as React.ReactElement);

    // With the mock returning the key as value, t("title") === "title"
    // CardTitle renders as a div with data-slot="card-title"
    const titleEl = container.querySelector('[data-slot="card-title"]');
    expect(titleEl).not.toBeNull();
    expect(titleEl?.textContent).toContain('title');
  });

  it('renders a back-to-login link pointing to /login', async () => {
    const { default: SignupConfirmationPage } = await import(
      '@/app/[locale]/(public)/signup/confirmation/page'
    );
    const element = await SignupConfirmationPage();
    const { container } = render(element as unknown as React.ReactElement);

    // The mocked Link renders as a plain <a> element; confirm href points to /login
    const loginLink = container.querySelector('a[href="/login"]');
    expect(loginLink).not.toBeNull();
  });
});

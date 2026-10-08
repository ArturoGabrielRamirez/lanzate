/**
 * Email Templates Tests
 *
 * Focused tests verifying that each branded email template renders
 * with the correct content: user email, store name, product name,
 * Lanzate logo, and branded header.
 *
 * Uses renderToStaticMarkup instead of @react-email/render to avoid
 * streaming SSR issues in Bun's test environment.
 */

import { describe, it, expect } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { LOGO_URL, BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { FirstProductEmail } from '@/features/global/components/email-templates/FirstProductEmail';
import { PasswordResetEmail } from '@/features/global/components/email-templates/PasswordResetEmail';
import { StoreCreatedEmail } from '@/features/global/components/email-templates/StoreCreatedEmail';
import { WelcomeEmail } from '@/features/global/components/email-templates/WelcomeEmail';

describe('WelcomeEmail template', () => {
  it('renders the user email address in the output', () => {
    const html = renderToStaticMarkup(WelcomeEmail({ email: 'user@test.com' }));
    expect(html).toContain('user@test.com');
  });

  it('includes the Lanzate logo URL', () => {
    const html = renderToStaticMarkup(WelcomeEmail({ email: 'user@test.com' }));
    expect(html).toContain(LOGO_URL);
  });

  it('includes the brand color in the output', () => {
    const html = renderToStaticMarkup(WelcomeEmail({ email: 'user@test.com' }));
    expect(html).toContain(BRAND_COLOR);
  });
});

describe('StoreCreatedEmail template', () => {
  it('renders the store name prominently', () => {
    const html = renderToStaticMarkup(StoreCreatedEmail({ email: 'owner@test.com', storeName: 'Mi Tienda' }));
    expect(html).toContain('Mi Tienda');
  });

  it('renders the user email address', () => {
    const html = renderToStaticMarkup(StoreCreatedEmail({ email: 'owner@test.com', storeName: 'Mi Tienda' }));
    expect(html).toContain('owner@test.com');
  });

  it('includes the Lanzate logo URL', () => {
    const html = renderToStaticMarkup(StoreCreatedEmail({ email: 'owner@test.com', storeName: 'Mi Tienda' }));
    expect(html).toContain(LOGO_URL);
  });
});

describe('FirstProductEmail template', () => {
  it('renders the product name in the congratulations message', () => {
    const html = renderToStaticMarkup(FirstProductEmail({ email: 'seller@test.com', productName: 'Camiseta Azul' }));
    expect(html).toContain('Camiseta Azul');
  });

  it('renders the user email address', () => {
    const html = renderToStaticMarkup(FirstProductEmail({ email: 'seller@test.com', productName: 'Camiseta Azul' }));
    expect(html).toContain('seller@test.com');
  });
});

describe('PasswordResetEmail template', () => {
  it('renders the user email address', () => {
    const html = renderToStaticMarkup(PasswordResetEmail({ email: 'reset@test.com' }));
    expect(html).toContain('reset@test.com');
  });

  it('includes guidance about checking email for reset link', () => {
    const html = renderToStaticMarkup(PasswordResetEmail({ email: 'reset@test.com' }));
    expect(html).toContain('enlace');
  });
});

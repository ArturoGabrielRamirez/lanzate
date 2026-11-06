/**
 * Email Templates Tests
 *
 * Focused tests verifying that each branded email template renders
 * with the correct content: user email, store name, product name,
 * Lanzate logo, and branded header.
 *
 * Uses @react-email/render (async): renderToStaticMarkup suspends on the first
 * template it renders in Bun's test environment and throws.
 */

import { render } from '@react-email/render';
import { describe, it, expect } from 'bun:test';

import { LOGO_URL, BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { FirstProductEmail } from '@/features/global/components/email-templates/FirstProductEmail';
import { PasswordResetEmail } from '@/features/global/components/email-templates/PasswordResetEmail';
import { StoreCreatedEmail } from '@/features/global/components/email-templates/StoreCreatedEmail';
import { WelcomeEmail } from '@/features/global/components/email-templates/WelcomeEmail';

describe('WelcomeEmail template', () => {
  it('renders the user email address in the output', async () => {
    const html = await render(WelcomeEmail({ email: 'user@test.com' }));
    expect(html).toContain('user@test.com');
  });

  it('includes the Lanzate logo URL', async () => {
    const html = await render(WelcomeEmail({ email: 'user@test.com' }));
    expect(html).toContain(LOGO_URL);
  });

  it('includes the brand color in the output', async () => {
    const html = await render(WelcomeEmail({ email: 'user@test.com' }));
    expect(html).toContain(BRAND_COLOR);
  });
});

describe('StoreCreatedEmail template', () => {
  it('renders the store name prominently', async () => {
    const html = await render(StoreCreatedEmail({ email: 'owner@test.com', storeName: 'Mi Tienda' }));
    expect(html).toContain('Mi Tienda');
  });

  it('renders the user email address', async () => {
    const html = await render(StoreCreatedEmail({ email: 'owner@test.com', storeName: 'Mi Tienda' }));
    expect(html).toContain('owner@test.com');
  });

  it('includes the Lanzate logo URL', async () => {
    const html = await render(StoreCreatedEmail({ email: 'owner@test.com', storeName: 'Mi Tienda' }));
    expect(html).toContain(LOGO_URL);
  });
});

describe('FirstProductEmail template', () => {
  it('renders the product name in the congratulations message', async () => {
    const html = await render(FirstProductEmail({ email: 'seller@test.com', productName: 'Camiseta Azul' }));
    expect(html).toContain('Camiseta Azul');
  });

  it('renders the user email address', async () => {
    const html = await render(FirstProductEmail({ email: 'seller@test.com', productName: 'Camiseta Azul' }));
    expect(html).toContain('seller@test.com');
  });
});

describe('PasswordResetEmail template', () => {
  it('renders the user email address', async () => {
    const html = await render(PasswordResetEmail({ email: 'reset@test.com' }));
    expect(html).toContain('reset@test.com');
  });

  it('includes guidance about checking email for reset link', async () => {
    const html = await render(PasswordResetEmail({ email: 'reset@test.com' }));
    expect(html).toContain('enlace');
  });
});

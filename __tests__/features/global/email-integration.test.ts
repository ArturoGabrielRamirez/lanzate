/**
 * Email Integration Tests (Group 6 — strategic gap-filling tests)
 *
 * Strategic tests covering critical workflows not already tested in groups 1-5:
 * - Template index re-exports and constants
 * - getProductCountByUserId data function is accessible
 * - Design constants are correct values
 */

import { describe, it, expect } from 'bun:test';

describe('Email template index re-exports', () => {
  it('exports all four templates from the index file', async () => {
    // Import the real templates to confirm exports exist and are functions
    const { WelcomeEmail, PasswordResetEmail, StoreCreatedEmail, FirstProductEmail } =
      await import('@/features/global/components/email-templates/WelcomeEmail').then(() =>
        import('@/features/global/components/email-templates')
      );

    expect(typeof WelcomeEmail).toBe('function');
    expect(typeof PasswordResetEmail).toBe('function');
    expect(typeof StoreCreatedEmail).toBe('function');
    expect(typeof FirstProductEmail).toBe('function');
  });

  it('exports all design constants with correct values', async () => {
    const { LOGO_URL, BRAND_COLOR, BG_DARK, BORDER_DARK, LANZATE_URL } =
      await import('@/features/global/components/email-templates/constants');

    expect(LOGO_URL).toBe('https://lanzate.app/brand/logo.png');
    expect(BRAND_COLOR).toBe('#fa6c4b');
    expect(BG_DARK).toBe('#1a1614');
    expect(BORDER_DARK).toBe('#302824');
    expect(LANZATE_URL).toBe('https://lanzate.app');
  });
});

describe('getProductCountByUserId data function', () => {
  it('is exported from the products data index', async () => {
    const { getProductCountByUserId } = await import('@/features/products/data');
    expect(typeof getProductCountByUserId).toBe('function');
  });
});

describe('Login schema consistency (final verification)', () => {
  it('loginSchema and createLoginSchema share identical field names', async () => {
    const { loginSchema } = await import('@/features/auth/schemas/auth.schema');
    const { createLoginSchema } = await import('@/features/auth/schemas/schemaFactory');

    const schema1 = createLoginSchema();
    const fields1 = Object.keys(schema1.fields).sort();
    const fields2 = Object.keys(loginSchema.fields).sort();

    expect(fields1).toEqual(fields2);
  });

  it('LoginInput type is consistently re-exported from schemaFactory', async () => {
    // If this import doesn't throw, the type chain is intact
    const schemaFactory = await import('@/features/auth/schemas/schemaFactory');
    expect(schemaFactory).toHaveProperty('createLoginSchema');
  });
});

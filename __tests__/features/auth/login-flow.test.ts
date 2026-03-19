/**
 * Login Flow Tests
 *
 * Focused tests verifying the login form wiring, schema consistency,
 * and action response structure for the signin flow.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

import { loginSchema, type LoginInput } from '@/features/auth/schemas/auth.schema';
import { createLoginSchema } from '@/features/auth/schemas/schemaFactory';

// ---------------------------------------------------------------------------
// Task 1.1: Schema consistency between auth.schema and schemaFactory
// ---------------------------------------------------------------------------

describe('Login Schema Consistency (auth.schema vs schemaFactory)', () => {
  it('createLoginSchema produces the same fields as loginSchema', () => {
    const schemaFromFactory = createLoginSchema();

    // Both schemas must have the same field keys
    const factoryFields = Object.keys(schemaFromFactory.fields);
    const staticFields = Object.keys(loginSchema.fields);

    expect(factoryFields.sort()).toEqual(staticFields.sort());
  });

  it('createLoginSchema validates email the same way as loginSchema', async () => {
    const schemaFromFactory = createLoginSchema();

    // Both should reject invalid email
    const invalidInput = { email: 'not-an-email', password: 'Password123' };

    await expect(loginSchema.validate(invalidInput)).rejects.toThrow();
    await expect(schemaFromFactory.validate(invalidInput)).rejects.toThrow();
  });

  it('createLoginSchema accepts valid input the same way as loginSchema', async () => {
    const schemaFromFactory = createLoginSchema();

    const validInput: LoginInput = { email: 'user@example.com', password: 'Password123' };

    const resultStatic = await loginSchema.validate(validInput);
    const resultFactory = await schemaFromFactory.validate(validInput);

    expect(resultStatic.email).toBe(resultFactory.email);
    expect(resultStatic.password).toBe(resultFactory.password);
  });

  it('createLoginSchema rejects empty password the same way as loginSchema', async () => {
    const schemaFromFactory = createLoginSchema();

    const input = { email: 'user@example.com', password: '' };

    await expect(loginSchema.validate(input)).rejects.toThrow();
    await expect(schemaFromFactory.validate(input)).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Task 1.1: handleLoginAction returns ServerResponse with hasError shape
// ---------------------------------------------------------------------------

describe('handleLoginAction response structure', () => {
  it('returns hasError true with invalid email format', async () => {
    const { handleLoginAction } = await import('@/features/auth/actions/handle-login.action');

    const result = await handleLoginAction({
      email: 'not-valid',
      password: 'Password123',
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
    expect(typeof result.message).toBe('string');
  });

  it('returns hasError true with empty password', async () => {
    const { handleLoginAction } = await import('@/features/auth/actions/handle-login.action');

    const result = await handleLoginAction({
      email: 'user@example.com',
      password: '',
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });

  it('returns ServerResponse shape on any call (hasError, message, payload)', async () => {
    const { handleLoginAction } = await import('@/features/auth/actions/handle-login.action');

    const result = await handleLoginAction({
      email: 'user@example.com',
      password: 'wrongpassword',
    });

    // Must always have all three keys regardless of outcome
    expect(result).toHaveProperty('hasError');
    expect(result).toHaveProperty('message');
    expect(result).toHaveProperty('payload');
  });
});

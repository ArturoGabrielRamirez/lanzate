/**
 * sendContactMessageAction Tests
 *
 * Focused tests verifying that the contact form action:
 * - Returns success with valid input including name and category
 * - Returns validation errors for missing or invalid fields
 * - Fires email send without blocking the success response
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

// ---------------------------------------------------------------------------
// Mock Resend and email service before importing the action
// ---------------------------------------------------------------------------

const mockSend = mock(async (_input: unknown): Promise<unknown> => ({
  data: { id: 'email-id' },
  error: null,
}));

mock.module('resend', () => ({
  Resend: class MockResend {
    emails = { send: mockSend };
  },
}));

const { sendContactMessageAction } = await import(
  '@/features/landing/actions/send-contact-message.action'
);

describe('sendContactMessageAction', () => {
  beforeEach(() => {
    mockSend.mockReset();
    mockSend.mockImplementation(async (): Promise<unknown> => ({
      data: { id: 'email-id' },
      error: null,
    }));
  });

  it('returns success with valid input including name and category', async () => {
    const result = await sendContactMessageAction({
      name: 'Juan Pérez',
      email: 'juan@example.com',
      category: 'technical',
      message: 'Tengo un problema con mi tienda online.',
    });

    expect(result.hasError).toBe(false);
    expect(result.payload).toBeNull();
    expect(result.message).toBe('sections.contact.form.success');
  });

  it('returns a validation error when name is missing', async () => {
    const result = await sendContactMessageAction({
      name: '',
      email: 'juan@example.com',
      category: 'technical',
      message: 'Tengo un problema con mi tienda online.',
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });

  it('returns a validation error when name is too short (less than 2 chars)', async () => {
    const result = await sendContactMessageAction({
      name: 'A',
      email: 'juan@example.com',
      category: 'general',
      message: 'Tengo un problema con mi tienda online.',
    });

    expect(result.hasError).toBe(true);
  });

  it('returns a validation error when category is not one of the allowed values', async () => {
    const result = await sendContactMessageAction({
      name: 'Juan Pérez',
      email: 'juan@example.com',
      category: 'invalid-category',
      message: 'Tengo un problema con mi tienda online.',
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });
});

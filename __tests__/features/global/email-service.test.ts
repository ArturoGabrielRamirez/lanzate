/**
 * Email Service Tests
 *
 * Focused tests verifying the sendEmail function behaviour:
 * correct parameter forwarding to Resend, success data return,
 * error propagation, and the EMAIL_FROM constant format.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';
import React from 'react';

// ---------------------------------------------------------------------------
// Mock Resend before importing the module under test
// ---------------------------------------------------------------------------

const mockSend = mock(async (_input: unknown): Promise<unknown> => ({
  data: { id: 'default-email-id' },
  error: null,
}));

mock.module('resend', () => ({
  Resend: class MockResend {
    emails = { send: mockSend };
  },
}));

// Import after mock is set up
const { sendEmail, EMAIL_FROM } = await import('@/features/global/services/email.service');

describe('Email Service', () => {
  beforeEach(() => {
    mockSend.mockReset();
    mockSend.mockImplementation(async (): Promise<unknown> => ({
      data: { id: 'default-email-id' },
      error: null,
    }));
  });

  it('EMAIL_FROM constant is correctly formatted', () => {
    // "Name <address>", with the branded sender of the mail.lanzate.app domain
    expect(EMAIL_FROM).toBe('Lanzate <hola@mail.lanzate.app>');
  });

  it('sendEmail calls resend.emails.send with correct parameters', async () => {
    const fakeComponent = React.createElement('div', null, 'Hello');
    await sendEmail({
      to: 'user@example.com',
      subject: 'Test Subject',
      react: fakeComponent,
    });

    expect(mockSend).toHaveBeenCalledTimes(1);
    const callArg = mockSend.mock.calls[0][0] as Record<string, unknown>;
    expect(callArg.to).toBe('user@example.com');
    expect(callArg.subject).toBe('Test Subject');
    expect(callArg.from).toBe(EMAIL_FROM);
    expect(callArg.react).toBe(fakeComponent);
  });

  it('sendEmail returns the Resend response data on success', async () => {
    mockSend.mockImplementation(async (): Promise<unknown> => ({
      data: { id: 'returned-id' },
      error: null,
    }));

    const result = await sendEmail({
      to: 'user@example.com',
      subject: 'Success Test',
      react: React.createElement('p', null, 'body'),
    });

    expect(result).toEqual({ id: 'returned-id' });
  });

  it('sendEmail throws when Resend returns an error', async () => {
    mockSend.mockImplementation(async (): Promise<unknown> => ({
      data: null,
      error: { message: 'Invalid API key', name: 'validation_error' },
    }));

    await expect(
      sendEmail({
        to: 'user@example.com',
        subject: 'Error Test',
        react: React.createElement('p', null, 'body'),
      })
    ).rejects.toThrow('Resend error: Invalid API key');
  });
});

/**
 * Email Service — replyTo Extension Tests
 *
 * Focused tests verifying that the optional `replyTo` field is correctly
 * forwarded to Resend's `emails.send()` call when provided, and omitted
 * entirely when not provided.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';
import React from 'react';

// ---------------------------------------------------------------------------
// Mock Resend before importing the module under test
// ---------------------------------------------------------------------------

const mockSend = mock(async (_input: unknown): Promise<unknown> => ({
  data: { id: 'test-id' },
  error: null,
}));

mock.module('resend', () => ({
  Resend: class MockResend {
    emails = { send: mockSend };
  },
}));

// Import after mock is set up
const { sendEmail } = await import('@/features/global/services/email.service');

describe('sendEmail — replyTo forwarding', () => {
  beforeEach(() => {
    mockSend.mockReset();
    mockSend.mockImplementation(async (): Promise<unknown> => ({
      data: { id: 'test-id' },
      error: null,
    }));
  });

  it('forwards reply_to to Resend when replyTo is provided', async () => {
    const fakeComponent = React.createElement('div', null, 'Test');
    await sendEmail({
      to: 'support@lanzate.app',
      subject: 'Test',
      react: fakeComponent,
      replyTo: 'user@example.com',
    });

    expect(mockSend).toHaveBeenCalledTimes(1);
    const callArg = mockSend.mock.calls[0][0] as Record<string, unknown>;
    expect(callArg.reply_to).toBe('user@example.com');
  });

  it('omits reply_to from the Resend call when replyTo is not provided', async () => {
    const fakeComponent = React.createElement('div', null, 'Test');
    await sendEmail({
      to: 'support@lanzate.app',
      subject: 'Test',
      react: fakeComponent,
    });

    expect(mockSend).toHaveBeenCalledTimes(1);
    const callArg = mockSend.mock.calls[0][0] as Record<string, unknown>;
    expect(callArg.reply_to).toBeUndefined();
  });

  it('still delivers to the correct recipient when replyTo is set', async () => {
    const fakeComponent = React.createElement('div', null, 'Test');
    await sendEmail({
      to: 'team@lanzate.app',
      subject: 'Support Inquiry',
      react: fakeComponent,
      replyTo: 'customer@example.com',
    });

    const callArg = mockSend.mock.calls[0][0] as Record<string, unknown>;
    expect(callArg.to).toBe('team@lanzate.app');
    expect(callArg.reply_to).toBe('customer@example.com');
  });

  it('EMAIL_SUPPORT constant is correctly set', async () => {
    const { EMAIL_SUPPORT } = await import('@/features/global/constants/email.constants');
    expect(EMAIL_SUPPORT).toBe('soporte@mail.lanzate.app');
  });
});

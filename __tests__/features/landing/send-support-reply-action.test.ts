/**
 * sendSupportReplyAction Tests
 *
 * Focused tests verifying that the reply action:
 * - Returns success with valid input
 * - Returns a validation error when replyMessage is missing or under 10 chars
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

// ---------------------------------------------------------------------------
// Mock Resend before importing the action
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

const { sendSupportReplyAction } = await import(
  '@/features/landing/actions/send-support-reply.action'
);

const validInput = {
  recipientEmail: 'user@example.com',
  recipientName: 'Juan Pérez',
  category: 'technical',
  originalMessage: 'Este es el mensaje original del usuario que tiene más de diez caracteres.',
  replyMessage: 'Esta es la respuesta del agente de soporte de Lanzate, con más de diez caracteres.',
  agentName: 'Carlos - Soporte',
};

describe('sendSupportReplyAction', () => {
  beforeEach(() => {
    mockSend.mockReset();
    mockSend.mockImplementation(async (): Promise<unknown> => ({
      data: { id: 'email-id' },
      error: null,
    }));
  });

  it('returns success with valid input', async () => {
    const result = await sendSupportReplyAction(validInput);

    expect(result.hasError).toBe(false);
    expect(result.payload).toBeNull();
    expect(result.message).toBe('reply.form.success');
  });

  it('returns validation error when replyMessage is missing', async () => {
    const result = await sendSupportReplyAction({
      ...validInput,
      replyMessage: '',
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });

  it('returns validation error when replyMessage is under 10 characters', async () => {
    const result = await sendSupportReplyAction({
      ...validInput,
      replyMessage: 'Corto',
    });

    expect(result.hasError).toBe(true);
  });

  it('returns validation error when originalMessage is under 10 characters', async () => {
    const result = await sendSupportReplyAction({
      ...validInput,
      originalMessage: 'Muy corto',
    });

    expect(result.hasError).toBe(true);
  });
});

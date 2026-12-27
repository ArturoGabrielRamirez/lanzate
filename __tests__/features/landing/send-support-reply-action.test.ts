/**
 * sendSupportReplyAction Tests
 *
 * Focused tests verifying that the reply action:
 * - Rejects a call without session (no email sent)
 * - Rejects a signed-in user that is not a Lanzate agent with UNAUTHORIZED, with no email sent,
 *   and with the same error even when the input is invalid (no hints about the input shape)
 * - Returns success with valid input for an agent
 * - Returns a validation error when replyMessage is missing or under 10 chars (agent)
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants';
import { LANZATE_AGENTS } from '@/features/layout/constants/lanzate-agents';

// ---------------------------------------------------------------------------
// Mock the session: the agent by default, overridden per test
// ---------------------------------------------------------------------------

const requireAuth = mock(async (): Promise<unknown> => ({
  dbUser: { id: 'agent-1', email: LANZATE_AGENTS[0] },
}));

mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', { requireAuth }));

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
    requireAuth.mockReset();
    requireAuth.mockImplementation(async () => ({
      dbUser: { id: 'agent-1', email: LANZATE_AGENTS[0] },
    }));
  });

  it('returns an error and sends nothing when there is no session', async () => {
    requireAuth.mockImplementation(async () => {
      throw new Error(AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED);
    });

    const result = await sendSupportReplyAction(validInput);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED);
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('returns UNAUTHORIZED and sends nothing when the user is not a Lanzate agent', async () => {
    requireAuth.mockImplementation(async () => ({
      dbUser: { id: 'user-2', email: 'cualquiera@example.com' },
    }));

    const result = await sendSupportReplyAction(validInput);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(AUTH_ERROR_MESSAGES.UNAUTHORIZED);
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('returns the same UNAUTHORIZED error to a non-agent even when the input is invalid', async () => {
    requireAuth.mockImplementation(async () => ({
      dbUser: { id: 'user-2', email: 'cualquiera@example.com' },
    }));

    const result = await sendSupportReplyAction({
      ...validInput,
      recipientEmail: 'no-es-un-mail',
      replyMessage: '',
    });

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(AUTH_ERROR_MESSAGES.UNAUTHORIZED);
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('sends the email when the user is a Lanzate agent (every agent in the list)', async () => {
    for (const agentEmail of LANZATE_AGENTS) {
      mockSend.mockClear();
      requireAuth.mockImplementation(async () => ({ dbUser: { id: 'a', email: agentEmail } }));

      const result = await sendSupportReplyAction(validInput);
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(result.hasError).toBe(false);
      expect(mockSend).toHaveBeenCalledTimes(1);
    }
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

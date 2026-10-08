/**
 * Summarize Conversation Service Tests — FR-3: Auto-Summarization
 *
 * Tests for summarizeConversationService and updateConversationSummaryData.
 *
 * summarizeConversationService wraps generateText from the `ai` package.
 * Both `ai` and `@ai-sdk/google` are mocked so no real AI calls are made.
 *
 * Closure strategy: a mutable `generateTextImpl` variable is captured by the
 * mock factory so individual tests can swap the AI response or force a throw
 * without re-importing the cached service module.
 *
 * updateConversationSummaryData is tested with a mocked prisma client to
 * verify the correct update call is made without touching the real database.
 */

import { describe, it, expect, mock } from 'bun:test';

import type { AiMessage } from '@prisma/client';

// ---------------------------------------------------------------------------
// Mutable generateText implementation — swap between tests via this variable
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let generateTextImpl: (params: any) => Promise<{ text: string }> = async () => ({
  text: 'Resumen de prueba generado.',
});

// Mock `ai` using a closure so the service always calls the current generateTextImpl
mock.module('ai', () => ({
  generateText: (params: unknown) => generateTextImpl(params),
}));

// Mock `@ai-sdk/google` — the model reference is passed to generateText but our
// mock ignores it, so any return value is fine
mock.module('@ai-sdk/google', () => ({
  google: () => 'mock-gemini-model',
}));

// ---------------------------------------------------------------------------
// Minimal AiMessage factory — only the fields read by summarizeConversationService
// ---------------------------------------------------------------------------

function makeMessage(
  role: 'USER' | 'ASSISTANT' | 'TOOL',
  content: string
): AiMessage {
  return {
    id: `msg-${Math.random().toString(36).slice(2)}`,
    conversationId: 'conv-test-1',
    role,
    content,
    imageUrls: [],
    toolContent: null,
    createdAt: new Date(),
  } as AiMessage;
}

// ─── summarizeConversationService ────────────────────────────────────────────

describe('summarizeConversationService — FR-3: auto-summarization', () => {
  it('returns a non-empty string when generateText succeeds', async () => {
    generateTextImpl = async () => ({ text: 'El usuario consultó sus ventas y creó el producto "Remera".' });

    const { summarizeConversationService } = await import(
      '@/features/ai-assistant/services/summarize-conversation.service'
    );

    const messages: AiMessage[] = [
      makeMessage('USER', '¿Cuánto vendí este mes?'),
      makeMessage('ASSISTANT', 'Vendiste $12.000 en los últimos 30 días.'),
      makeMessage('USER', 'Creá un producto llamado Remera con precio $2000 y 10 unidades.'),
      makeMessage('ASSISTANT', '¡Listo! Creé el producto "Remera".'),
    ];

    const result = await summarizeConversationService({ messages });

    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
    expect(result).toBe('El usuario consultó sus ventas y creó el producto "Remera".');
  });

  it('propagates the error when generateText throws', async () => {
    generateTextImpl = async () => {
      throw new Error('AI service unavailable');
    };

    const { summarizeConversationService } = await import(
      '@/features/ai-assistant/services/summarize-conversation.service'
    );

    const messages: AiMessage[] = [makeMessage('USER', 'Hola')];

    let caughtError: unknown;
    try {
      await summarizeConversationService({ messages });
    } catch (err) {
      caughtError = err;
    }

    // The service has no try-catch — errors propagate so the route handler
    // can catch and log them without breaking the streaming response
    expect(caughtError).toBeDefined();
    expect((caughtError as Error).message).toBe('AI service unavailable');
  });
});

// ─── updateConversationSummaryData ───────────────────────────────────────────

describe('updateConversationSummaryData — FR-3: summary persistence', () => {
  it('calls prisma.aiConversation.update with the correct conversationId and contextSummary', async () => {
    // Track the arguments passed to prisma.aiConversation.update
    let capturedUpdateArgs: unknown = null;

    mock.module('@/lib/prisma', () => ({
      prisma: {
        aiConversation: {
          update: async (args: unknown) => {
            capturedUpdateArgs = args;
          },
        },
      },
    }));

    const { updateConversationSummaryData } = await import(
      '@/features/ai-assistant/data/update-conversation-summary.data'
    );

    await updateConversationSummaryData({
      conversationId: 'conv-abc-123',
      summary: 'El usuario editó precios y creó dos productos nuevos.',
    });

    expect(capturedUpdateArgs).toEqual({
      where: { id: 'conv-abc-123' },
      data: { contextSummary: 'El usuario editó precios y creó dos productos nuevos.' },
    });
  });
});

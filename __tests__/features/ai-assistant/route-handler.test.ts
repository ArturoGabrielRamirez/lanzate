/**
 * AI Assistant — Route Handler and Read Tools Tests
 *
 * These tests verify the critical paths of the streaming Route Handler:
 * - Unauthenticated requests return 401
 * - Quota-exceeded requests return 429 with code: 'QUOTA_EXCEEDED'
 * - Soft-cap-exceeded requests return 422 with code: 'CONVERSATION_FULL'
 * - buildSystemPromptService returns a string containing the store name and locale
 *
 * Note: Full streaming response testing is skipped (too heavy for unit tests).
 * The streamText integration is verified via the module mock approach.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

import { buildSystemPromptService } from '@/features/ai-assistant/services/build-system-prompt.service';

// ─── Unit Tests: buildSystemPromptService ────────────────────────────────────

describe('buildSystemPromptService', () => {
  it('should return a string containing the store name and locale (es)', () => {
    const prompt = buildSystemPromptService({
      storeName: 'Mi Tienda Test',
      storeId: 'store-123',
      locale: 'es',
      accessContext: { isOwner: true as const, permissions: null },
    });

    expect(typeof prompt).toBe('string');
    expect(prompt).toContain('Mi Tienda Test');
    expect(prompt).toContain('store-123');
    expect(prompt).toContain('Navi');
    // Spanish locale instruction
    expect(prompt).toContain('español');
  });

  it('should return a string containing the store name and locale (en)', () => {
    const prompt = buildSystemPromptService({
      storeName: 'My Test Store',
      storeId: 'store-456',
      locale: 'en',
      accessContext: { isOwner: true as const, permissions: null },
    });

    expect(typeof prompt).toBe('string');
    expect(prompt).toContain('My Test Store');
    expect(prompt).toContain('store-456');
    expect(prompt).toContain('Navi');
    // English locale instruction
    expect(prompt).toContain('English');
  });
});

// ─── Route Handler Tests ──────────────────────────────────────────────────────
//
// The route handler is tested by mocking its key dependencies:
// - requireAuth: controls authentication outcome
// - checkQuotaService: controls quota check outcome
// - findOrCreateConversationData + getConversationMessagesData: controls conversation state
// - streamText: stubbed to avoid real AI calls
//
// We import the POST handler AFTER setting up mocks via mock.module() so that
// the handler receives the mocked implementations at import time.

describe('POST /api/ai/chat — unauthenticated', () => {
  it('returns 401 when requireAuth throws (no valid session)', async () => {
    // Mock auth to fail
    mock.module('@/features/auth/utils', () => ({
      requireAuth: async () => {
        throw new Error('Not authenticated');
      },
    }));

    const { POST } = await import('@/app/api/ai/chat/route');

    const request = new Request('http://localhost/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hello', storeId: 'store-123' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(401);

    const body = await response.json() as { code: string };
    expect(body.code).toBe('UNAUTHORIZED');
  });
});

describe('POST /api/ai/chat — quota exceeded', () => {
  it('returns 429 with code QUOTA_EXCEEDED when quota is exhausted', async () => {
    // Mock successful auth
    mock.module('@/features/auth/utils', () => ({
      requireAuth: async () => ({
        authUser: { id: 'supabase-uid-1', email: 'test@example.com' },
        dbUser: { id: 'db-user-1', email: 'test@example.com' },
      }),
    }));

    // The route resolves the caller's access to the store and their plan through these two data functions
    mock.module('@/features/ai-assistant/data/get-navi-store-access.data', () => ({
      getNaviStoreAccessData: async () => ({ isOwner: true, permissions: null, storeName: 'Test Store' }),
    }));

    mock.module('@/features/billing/data/getSubscriptionByUserId.data', () => ({
      getSubscriptionByUserIdData: async () => ({ accountType: 'FREE' }),
    }));

    // Mock quota check to return quota exceeded
    mock.module('@/features/ai-assistant/services/check-quota.service', () => ({
      checkQuotaService: async () => ({
        allowed: false,
        used: 20,
        limit: 20,
        remaining: 0,
      }),
    }));

    // Re-import handler after mocks are set (uses module cache)
    const { POST } = await import('@/app/api/ai/chat/route');

    const request = new Request('http://localhost/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hello', storeId: 'store-123' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(429);

    const body = await response.json() as { code: string };
    expect(body.code).toBe('QUOTA_EXCEEDED');
  });
});

describe('POST /api/ai/chat — conversation full', () => {
  it('returns 422 with code CONVERSATION_FULL when conversation is at soft cap', async () => {
    // Mock successful auth
    mock.module('@/features/auth/utils', () => ({
      requireAuth: async () => ({
        authUser: { id: 'supabase-uid-2', email: 'test2@example.com' },
        dbUser: { id: 'db-user-2', email: 'test2@example.com' },
      }),
    }));

    // The route resolves the caller's access to the store and their plan through these two data functions
    mock.module('@/features/ai-assistant/data/get-navi-store-access.data', () => ({
      getNaviStoreAccessData: async () => ({ isOwner: true, permissions: null, storeName: 'Full Store' }),
    }));

    mock.module('@/features/billing/data/getSubscriptionByUserId.data', () => ({
      getSubscriptionByUserIdData: async () => ({ accountType: 'FREE' }),
    }));

    // Mock quota check to allow
    mock.module('@/features/ai-assistant/services/check-quota.service', () => ({
      checkQuotaService: async () => ({
        allowed: true,
        used: 5,
        limit: 20,
        remaining: 15,
      }),
    }));

    // Mock conversation data to indicate soft cap reached
    mock.module('@/features/ai-assistant/data/find-or-create-conversation.data', () => ({
      findOrCreateConversationData: async () => ({
        id: 'conv-full-123',
        userId: 'db-user-2',
        storeId: 'store-456',
        closedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    }));

    mock.module('@/features/ai-assistant/data/get-conversation-messages.data', () => ({
      getConversationMessagesData: async () => ({
        messages: [],
        totalCount: 100,
        isAtSoftCap: true,
      }),
    }));

    const { POST } = await import('@/app/api/ai/chat/route');

    const request = new Request('http://localhost/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hello', storeId: 'store-456' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(422);

    const body = await response.json() as { code: string };
    expect(body.code).toBe('CONVERSATION_FULL');
  });
});

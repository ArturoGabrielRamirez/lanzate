/**
 * AI Assistant — Conversation and Message Data Layer Tests
 *
 * These tests verify the critical paths of the AI conversation data functions:
 * - Creating and associating conversations to the correct user and store
 * - Appending messages and reading them back from the conversation
 * - Soft-cap detection when a conversation reaches the message limit
 * - Fetching last N messages in chronological order with correct count
 *
 * Each test uses isolated data and cleans up after itself via beforeAll/afterAll.
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { appendMessageData } from '@/features/ai-assistant/data/append-message.data';
import { findOrCreateConversationData } from '@/features/ai-assistant/data/find-or-create-conversation.data';
import { getConversationMessagesData } from '@/features/ai-assistant/data/get-conversation-messages.data';
import { prisma } from '@/lib/prisma';

// Unique identifiers to prevent conflicts with other test runs
const TEST_EMAIL = 'ai-data-test-user@example.com';
const TEST_SUPABASE_ID = 'ai-data-test-supabase-id-001';
const TEST_SUBDOMAIN = 'ai-data-test-store-001';

let testUserId: string;
let testStoreId: string;

beforeAll(async () => {
  // Clean up any leftover test data from previous runs
  await prisma.aiConversation.deleteMany({
    where: { store: { subdomain: TEST_SUBDOMAIN } },
  });
  await prisma.store.deleteMany({ where: { subdomain: TEST_SUBDOMAIN } });
  await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });

  // Create a test user
  const user = await prisma.user.create({
    data: {
      email: TEST_EMAIL,
      username: 'ai-data-test-user',
      supabaseId: TEST_SUPABASE_ID,
    },
  });
  testUserId = user.id;

  // Create a test store
  const store = await prisma.store.create({
    data: {
      name: 'AI Data Test Store',
      subdomain: TEST_SUBDOMAIN,
      ownerId: testUserId,
    },
  });
  testStoreId = store.id;
});

afterAll(async () => {
  // Clean up in dependency order (child → parent)
  await prisma.aiConversation.deleteMany({ where: { userId: testUserId } });
  await prisma.store.deleteMany({ where: { id: testStoreId } });
  await prisma.user.deleteMany({ where: { id: testUserId } });
});

describe('findOrCreateConversationData', () => {
  it('should create a new conversation associated to the correct user and store', async () => {
    const conversation = await findOrCreateConversationData(
      testUserId,
      testStoreId
    );

    expect(conversation).toBeDefined();
    expect(conversation.userId).toBe(testUserId);
    expect(conversation.storeId).toBe(testStoreId);
    expect(conversation.closedAt).toBeNull();
    expect(conversation.id).toBeTruthy();
    expect(conversation.createdAt).toBeInstanceOf(Date);
  });

  it('should return the same open conversation on a second call for the same user and store', async () => {
    const first = await findOrCreateConversationData(testUserId, testStoreId);
    const second = await findOrCreateConversationData(testUserId, testStoreId);

    // Must be the same record — no duplicate open conversations
    expect(second.id).toBe(first.id);
  });
});

describe('appendMessageData', () => {
  it('should append an AiMessage and make it readable from the conversation', async () => {
    const conversation = await findOrCreateConversationData(
      testUserId,
      testStoreId
    );

    const message = await appendMessageData({
      conversationId: conversation.id,
      role: 'USER',
      content: 'Hola Lanzatito, ¿cuántos productos tengo?',
    });

    expect(message).toBeDefined();
    expect(message.conversationId).toBe(conversation.id);
    expect(message.role).toBe('USER');
    expect(message.content).toBe('Hola Lanzatito, ¿cuántos productos tengo?');
    expect(message.imageUrls).toEqual([]);
    expect(message.createdAt).toBeInstanceOf(Date);

    // Verify the message is readable via the conversation relation
    const fromDb = await prisma.aiConversation.findUnique({
      where: { id: conversation.id },
      include: { messages: true },
    });

    expect(fromDb?.messages.some((m) => m.id === message.id)).toBe(true);
  });
});

describe('getConversationMessagesData', () => {
  it('should fetch last N messages in chronological order (ASC) with correct count', async () => {
    // Create a fresh conversation for this test
    const conversation = await prisma.aiConversation.create({
      data: { userId: testUserId, storeId: testStoreId },
    });

    // Insert 5 messages with a small delay to ensure ordering
    const contents = ['msg-1', 'msg-2', 'msg-3', 'msg-4', 'msg-5'];
    for (const content of contents) {
      await appendMessageData({
        conversationId: conversation.id,
        role: 'USER',
        content,
      });
    }

    // Request last 3 messages
    const result = await getConversationMessagesData(conversation.id, {
      limit: 3,
    });

    expect(result.totalCount).toBe(5);
    expect(result.messages).toHaveLength(3);
    // Messages should be in chronological ASC order (oldest first within the window)
    expect(result.messages[0].content).toBe('msg-3');
    expect(result.messages[1].content).toBe('msg-4');
    expect(result.messages[2].content).toBe('msg-5');
    expect(result.isAtSoftCap).toBe(false);

    // Clean up
    await prisma.aiConversation.delete({ where: { id: conversation.id } });
  });

  it('should return isAtSoftCap=true when totalCount reaches the softCapLimit', async () => {
    // Create a fresh conversation for this test
    const conversation = await prisma.aiConversation.create({
      data: { userId: testUserId, storeId: testStoreId },
    });

    // Use createMany to efficiently insert messages at the soft cap limit
    const softCap = 5;
    await prisma.aiMessage.createMany({
      data: Array.from({ length: softCap }, (_, i) => ({
        conversationId: conversation.id,
        role: 'USER' as const,
        content: `cap-test-msg-${i + 1}`,
        imageUrls: [],
      })),
    });

    // With softCapLimit set to 5 and totalCount = 5, isAtSoftCap should be true
    const result = await getConversationMessagesData(conversation.id, {
      softCapLimit: softCap,
    });

    expect(result.totalCount).toBe(softCap);
    expect(result.isAtSoftCap).toBe(true);

    // Clean up
    await prisma.aiConversation.delete({ where: { id: conversation.id } });
  });
});

/**
 * WhatsApp Bot — Webhook Handler Tests
 *
 * 1. Pure unit tests (no DB): signature verification, constants
 * 2. DB-dependent tests: store resolution and deduplication
 *    (gracefully skip if whatsapp tables do not exist — run migrations first)
 */

import { createHmac } from 'crypto';

import { describe, it, expect, beforeAll, afterAll, afterEach } from 'bun:test';

import { ONBOARDING_MESSAGE, QUOTA_EXCEEDED_MESSAGE } from '@/features/whatsapp-bot/constants/whatsapp.constants';
import { verifyWhatsappSignature } from '@/features/whatsapp-bot/services/verify-whatsapp-signature.service';
import { prisma } from '@/lib/prisma';

const TEST_APP_SECRET = 'wh-test-app-secret-001';
const TEST_USER_EMAIL = 'wh-test-user@example.com';
const TEST_USER_SUPABASE_ID = 'wh-test-supabase-id-001';
const TEST_STORE_SUBDOMAIN = 'wh-test-store-001';

let testUserId: string;
let testStoreId: string;

beforeAll(async () => {
  await prisma.store.deleteMany({ where: { subdomain: TEST_STORE_SUBDOMAIN } });
  await prisma.user.deleteMany({ where: { email: TEST_USER_EMAIL } });

  const user = await prisma.user.create({
    data: { email: TEST_USER_EMAIL, username: 'wh-test-user-001', supabaseId: TEST_USER_SUPABASE_ID },
  });
  testUserId = user.id;

  const store = await prisma.store.create({
    data: { name: 'Webhook Test Store', subdomain: TEST_STORE_SUBDOMAIN, ownerId: testUserId },
  });
  testStoreId = store.id;

  process.env.WHATSAPP_APP_SECRET = TEST_APP_SECRET;
});

afterAll(async () => {
  await prisma.store.deleteMany({ where: { id: testStoreId } });
  await prisma.user.deleteMany({ where: { id: testUserId } });
  delete process.env.WHATSAPP_APP_SECRET;
});

function makeSignature(body: string, secret: string): string {
  const hex = createHmac('sha256', secret).update(body, 'utf8').digest('hex');
  return `sha256=${hex}`;
}

// --------------------------------------------------------------------------
// Pure unit tests
// --------------------------------------------------------------------------

describe('POST signature verification', () => {
  const body = JSON.stringify({ test: true });

  it('returns true for a valid signature', () => {
    const sig = makeSignature(body, TEST_APP_SECRET);
    expect(verifyWhatsappSignature(body, sig)).toBe(true);
  });

  it('returns false for an invalid signature', () => {
    expect(verifyWhatsappSignature(body, 'sha256=deadbeef')).toBe(false);
  });

  it('returns false when header is null', () => {
    expect(verifyWhatsappSignature(body, null)).toBe(false);
  });
});

describe('Webhook constants', () => {
  it('ONBOARDING_MESSAGE mentions Navi', () => {
    expect(typeof ONBOARDING_MESSAGE).toBe('string');
    expect(ONBOARDING_MESSAGE.length).toBeGreaterThan(0);
    expect(ONBOARDING_MESSAGE).toContain('Navi');
  });

  it('QUOTA_EXCEEDED_MESSAGE is non-empty', () => {
    expect(typeof QUOTA_EXCEEDED_MESSAGE).toBe('string');
    expect(QUOTA_EXCEEDED_MESSAGE.length).toBeGreaterThan(0);
  });
});

// --------------------------------------------------------------------------
// Migration-dependent tests (whatsapp_sessions + whatsapp_messages)
// --------------------------------------------------------------------------

describe('Store resolution (requires whatsapp migrations)', () => {
  const PHONE = '+5491199998888';

  afterEach(async () => {
    try {
      await prisma.whatsappSession.deleteMany({ where: { phoneNumber: PHONE } });
    } catch { /* table may not exist */ }
  });

  it('resolves store from subdomain in message text', async () => {
    const { resolveStoreService } = await import('@/features/whatsapp-bot/services/resolve-store.service');
    let result;
    try {
      result = await resolveStoreService({ phoneNumber: PHONE, messageText: `hola ${TEST_STORE_SUBDOMAIN}` });
    } catch (err: unknown) {
      if (err instanceof Error && (err.message?.includes('whatsapp_sessions') || err.message?.includes('does not exist'))) {
        console.warn('[SKIP] whatsapp_sessions table not found — run migrations first');
        return;
      }
      throw err;
    }
    expect(result).not.toBeNull();
    expect(result!.storeId).toBe(testStoreId);
    expect(result!.subdomain).toBe(TEST_STORE_SUBDOMAIN);
  });

  it('returns null for an unknown subdomain', async () => {
    const { resolveStoreService } = await import('@/features/whatsapp-bot/services/resolve-store.service');
    let result;
    try {
      result = await resolveStoreService({ phoneNumber: PHONE, messageText: 'hola tienda-que-no-existe-xyz99' });
    } catch (err: unknown) {
      if (err instanceof Error && (err.message?.includes('whatsapp_sessions') || err.message?.includes('does not exist'))) {
        console.warn('[SKIP] whatsapp_sessions table not found — run migrations first');
        return;
      }
      throw err;
    }
    expect(result).toBeNull();
  });

  it('reuses existing session when one exists for the phone number', async () => {
    let session;
    try {
      session = await prisma.whatsappSession.create({
        data: { phoneNumber: PHONE, storeId: testStoreId, lastMessageAt: new Date() },
      });
    } catch {
      console.warn('[SKIP] whatsapp_sessions table not found — run migrations first');
      return;
    }
    const { resolveStoreService } = await import('@/features/whatsapp-bot/services/resolve-store.service');
    const result = await resolveStoreService({ phoneNumber: PHONE, messageText: 'Qué productos tienen?' });
    expect(result).not.toBeNull();
    expect(result!.storeId).toBe(testStoreId);
    await prisma.whatsappSession.deleteMany({ where: { id: session.id } });
  });
});

describe('Deduplication via waMessageId (requires migrations)', () => {
  const PHONE = '+5491177775555';
  const WA_MSG_ID = 'wamid.dedup-test-001';

  afterEach(async () => {
    try {
      await prisma.whatsappMessage.deleteMany({ where: { waMessageId: WA_MSG_ID } });
      await prisma.whatsappSession.deleteMany({ where: { phoneNumber: PHONE } });
    } catch { /* tables may not exist */ }
  });

  it('unique constraint prevents duplicate waMessageId insertion', async () => {
    let session;
    try {
      session = await prisma.whatsappSession.create({
        data: { phoneNumber: PHONE, storeId: testStoreId, lastMessageAt: new Date() },
      });
    } catch {
      console.warn('[SKIP] whatsapp_sessions table not found — run migrations first');
      return;
    }
    await prisma.whatsappMessage.create({
      data: { sessionId: session.id, waMessageId: WA_MSG_ID, role: 'USER', content: 'hola' },
    });
    await expect(
      prisma.whatsappMessage.create({
        data: { sessionId: session.id, waMessageId: WA_MSG_ID, role: 'USER', content: 'duplicado' },
      })
    ).rejects.toThrow();
    const count = await prisma.whatsappMessage.count({ where: { waMessageId: WA_MSG_ID } });
    expect(count).toBe(1);
  });
});

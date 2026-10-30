/**
 * WhatsApp Bot — Services Unit Tests
 *
 * Covers:
 * - verifyWhatsappSignature: valid HMAC matches, tampered body / wrong key returns false
 * - buildWhatsappReadTools: list_products output has no "productId"; list_branches has no "branchId"
 * - sendWhatsappMessage: text over 4096 chars is truncated to exactly 4096 before sending
 */

import { createHmac } from 'crypto';

import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, mock } from 'bun:test';

import { createProductFromAiData } from '@/features/ai-assistant/data/create-product-from-ai.data';
import { WHATSAPP_TEXT_MAX_LENGTH } from '@/features/whatsapp-bot/constants/whatsapp.constants';
import { verifyWhatsappSignature } from '@/features/whatsapp-bot/services/verify-whatsapp-signature.service';
import { sendWhatsappMessage } from '@/features/whatsapp-bot/services/whatsapp-api.service';
import { buildWhatsappReadTools } from '@/features/whatsapp-bot/services/whatsapp-tools.service';
import { prisma } from '@/lib/prisma';

// ---------------------------------------------------------------------------
// Test data for DB-backed tool tests
// ---------------------------------------------------------------------------

const TEST_EMAIL = 'whatsapp-services-test@example.com';
const TEST_SUPABASE_ID = 'whatsapp-services-supabase-001';
const TEST_SUBDOMAIN = 'whatsapp-services-store-001';

let testUserId: string;
let testStoreId: string;
let testBranchId: string;
let testProductId: string;

beforeAll(async () => {
  await prisma.store.deleteMany({ where: { subdomain: TEST_SUBDOMAIN } });
  await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });

  const user = await prisma.user.create({
    data: { email: TEST_EMAIL, username: 'wa-services-test-001', supabaseId: TEST_SUPABASE_ID },
  });
  testUserId = user.id;

  const store = await prisma.store.create({
    data: { name: 'WhatsApp Services Test Store', subdomain: TEST_SUBDOMAIN, ownerId: testUserId },
  });
  testStoreId = store.id;

  // Create a branch with a known ID we can check is NOT in output
  const branch = await prisma.branch.create({
    data: { storeId: testStoreId, name: 'Sucursal Principal Test', address: 'Calle Falsa 123', isMain: true },
  });
  testBranchId = branch.id;

  // Create a product via the AI data function (handles slug/sku automatically)
  const product = await createProductFromAiData({
    storeId: testStoreId,
    name: 'Producto Test WhatsApp',
    price: 1500,
    stock: 25,
  });
  testProductId = product.id;
});

afterAll(async () => {
  await prisma.product.deleteMany({ where: { storeId: testStoreId } });
  await prisma.branch.deleteMany({ where: { storeId: testStoreId } });
  await prisma.store.deleteMany({ where: { id: testStoreId } });
  await prisma.user.deleteMany({ where: { id: testUserId } });
});

// ---------------------------------------------------------------------------
// verifyWhatsappSignature
// ---------------------------------------------------------------------------

describe('verifyWhatsappSignature', () => {
  const APP_SECRET = 'test-app-secret-for-signature';
  const TEST_BODY = JSON.stringify({ entry: [{ id: 'test' }] });

  function makeSignature(body: string, secret: string): string {
    const hex = createHmac('sha256', secret).update(body, 'utf8').digest('hex');
    return `sha256=${hex}`;
  }

  beforeEach(() => {
    process.env.WHATSAPP_APP_SECRET = APP_SECRET;
  });

  afterEach(() => {
    delete process.env.WHATSAPP_APP_SECRET;
  });

  it('should return true when the signature is valid', () => {
    const sig = makeSignature(TEST_BODY, APP_SECRET);
    expect(verifyWhatsappSignature(TEST_BODY, sig)).toBe(true);
  });

  it('should return false when the body has been tampered', () => {
    const sig = makeSignature(TEST_BODY, APP_SECRET);
    const tamperedBody = TEST_BODY + ' ';
    expect(verifyWhatsappSignature(tamperedBody, sig)).toBe(false);
  });

  it('should return false when the signature uses the wrong secret', () => {
    const sig = makeSignature(TEST_BODY, 'wrong-secret');
    expect(verifyWhatsappSignature(TEST_BODY, sig)).toBe(false);
  });

  it('should return false when the signature header is null', () => {
    expect(verifyWhatsappSignature(TEST_BODY, null)).toBe(false);
  });

  it('should return false when the signature header is missing the sha256= prefix', () => {
    const hex = createHmac('sha256', APP_SECRET).update(TEST_BODY, 'utf8').digest('hex');
    expect(verifyWhatsappSignature(TEST_BODY, hex)).toBe(false);
  });

  it('should return false when WHATSAPP_APP_SECRET is not set', () => {
    delete process.env.WHATSAPP_APP_SECRET;
    const sig = makeSignature(TEST_BODY, APP_SECRET);
    expect(verifyWhatsappSignature(TEST_BODY, sig)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// buildWhatsappReadTools — output must not expose internal IDs
// ---------------------------------------------------------------------------

describe('buildWhatsappReadTools', () => {
  it('list_products output should NOT contain the product DB id', async () => {
    const tools = buildWhatsappReadTools(testStoreId);
    const result = await (tools.list_products.execute as unknown as (p: {name_filter?: string}) => Promise<string>)({ name_filter: undefined });

    expect(typeof result).toBe('string');
    // The product name should appear
    expect(result).toContain('Producto Test WhatsApp');
    // The internal product DB id must NOT appear
    expect(result).not.toContain(testProductId);
    // "productId" as a label must NOT appear
    expect(result).not.toContain('productId');
    // Price should appear
    expect(result).toContain('$1500');
  });

  it('list_branches output should NOT contain the branch DB id', async () => {
    const tools = buildWhatsappReadTools(testStoreId);
    const result = await (tools.list_branches.execute as unknown as () => Promise<string>)();

    expect(typeof result).toBe('string');
    // Branch name should appear
    expect(result).toContain('Sucursal Principal Test');
    // Internal branch DB id must NOT appear
    expect(result).not.toContain(testBranchId);
    // "branchId" as a label must NOT appear
    expect(result).not.toContain('branchId');
    // Address should appear
    expect(result).toContain('Calle Falsa 123');
  });

  it('list_products returns empty message when no products match name_filter', async () => {
    const tools = buildWhatsappReadTools(testStoreId);
    const result = await (tools.list_products.execute as unknown as (p: {name_filter?: string}) => Promise<string>)({ name_filter: 'producto-que-no-existe-xyz' });

    expect(typeof result).toBe('string');
    expect(result).toContain('No encontré productos');
  });
});

// ---------------------------------------------------------------------------
// sendWhatsappMessage — truncation
// ---------------------------------------------------------------------------

describe('sendWhatsappMessage', () => {
  beforeEach(() => {
    process.env.WHATSAPP_PHONE_NUMBER_ID = 'test-phone-id';
    process.env.WHATSAPP_ACCESS_TOKEN = 'test-access-token';
  });

  afterEach(() => {
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.WHATSAPP_ACCESS_TOKEN;
  });

  it('should truncate text over 4096 characters before sending', async () => {
    const longText = 'A'.repeat(WHATSAPP_TEXT_MAX_LENGTH + 500);
    let capturedBody: string | null = null;

    // Mock global fetch
    const originalFetch = globalThis.fetch;
    globalThis.fetch = mock(async (_url: RequestInfo, init?: RequestInit) => {
      capturedBody = init?.body as string;
      return new Response(JSON.stringify({ messages: [{ id: 'mock-id' }] }), { status: 200 });
    }) as unknown as typeof fetch;

    await sendWhatsappMessage({ to: '5491100000000', text: longText });

    expect(capturedBody).not.toBeNull();
    const parsed = JSON.parse(capturedBody!);
    expect(parsed.text.body.length).toBe(WHATSAPP_TEXT_MAX_LENGTH);
    expect(parsed.text.body.length).not.toBe(longText.length);

    globalThis.fetch = originalFetch;
  });

  it('should send text of exactly 4096 chars without modification', async () => {
    const exactText = 'B'.repeat(WHATSAPP_TEXT_MAX_LENGTH);
    let capturedBody: string | null = null;

    const originalFetch = globalThis.fetch;
    globalThis.fetch = mock(async (_url: RequestInfo, init?: RequestInit) => {
      capturedBody = init?.body as string;
      return new Response(JSON.stringify({ messages: [{ id: 'mock-id' }] }), { status: 200 });
    }) as unknown as typeof fetch;

    await sendWhatsappMessage({ to: '5491100000000', text: exactText });

    const parsed = JSON.parse(capturedBody!);
    expect(parsed.text.body.length).toBe(WHATSAPP_TEXT_MAX_LENGTH);

    globalThis.fetch = originalFetch;
  });

  it('should throw when the API returns a non-2xx status', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = mock(async () => {
      return new Response('Unauthorized', { status: 401 });
    }) as unknown as typeof fetch;

    await expect(
      sendWhatsappMessage({ to: '5491100000000', text: 'test' })
    ).rejects.toThrow('WhatsApp API error 401');

    globalThis.fetch = originalFetch;
  });
});

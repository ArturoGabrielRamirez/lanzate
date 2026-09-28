/**
 * AI Assistant — Integration Tests (Group 9 Gap Analysis)
 *
 * Covers critical paths not addressed by the per-group unit tests:
 *
 * DB Integration (real database):
 *   1. closeConversationData sets closedAt to a non-null Date
 *   2. findOrCreateConversationData creates a NEW open conversation after the
 *      previous one is closed
 *   3. checkQuotaService (upsert) + incrementCallsUsedData succeed end-to-end
 *      without a pre-existing AiUsage record
 *
 * Unit — eviction service (mocked data dependencies):
 *   4. evictConversationsService calls deleteConversationData for every
 *      candidate conversation returned by listEvictableConversationsData
 *   5. evictConversationsService returns { evicted: 0 } when no candidates exist
 *   6. evictConversationsService passes the correct retention days per plan
 *      (FREE=7, PRO=30, ENTERPRISE=90)
 *
 * Component — panel view transitions (happy-dom, framer-motion mocked):
 *   7. QuotaExhaustedView renders LanzatitoMascot with data-state="error"
 *   8. QuotaExhaustedView renders a link pointing to the billing/upgrade path
 *   9. ConversationFullView renders LanzatitoMascot with data-state="listo"
 *  10. ConversationFullView calls onStartNew when the button is clicked
 */

// ─── Eviction Service Mock State ──────────────────────────────────────────────
//
// Mutable module-level arrays so the mock factory closures can be controlled
// per-test without recreating mock.module() registrations.

/** The conversations that listEvictableConversationsData will return. */
let mockEvictableResults: Array<{
  id: string;
  userId: string;
  storeId: string;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}> = [];

/** Retention-days values captured from calls to listEvictableConversationsData. */
const capturedRetentionDays: number[] = [];

/** Conversation IDs captured from calls to deleteConversationData. */
const deletedConversationIds: string[] = [];

// ─── Module Mocks (hoisted above imports by Bun's test runner) ────────────────

import { describe, it, expect, mock, beforeAll, afterAll, beforeEach } from 'bun:test';
import { act, fireEvent, render } from '@testing-library/react';

// Mock the two data functions consumed by evictConversationsService so the
// eviction unit tests do not hit the real database.
mock.module('@/features/ai-assistant/data/list-evictable-conversations.data', () => ({
  listEvictableConversationsData: async (days: number) => {
    capturedRetentionDays.push(days);
    return mockEvictableResults;
  },
}));

mock.module('@/features/ai-assistant/data/delete-conversation.data', () => ({
  deleteConversationData: async (id: string) => {
    deletedConversationIds.push(id);
  },
}));

// Mock framer-motion so component tests run in happy-dom without animation APIs.
mock.module('framer-motion', () => ({
  motion: {
    g: ({
      children,
      animate,
      transition,
      ...props
    }: React.SVGAttributes<SVGGElement> & {
      children?: React.ReactNode;
      animate?: unknown;
      transition?: unknown;
    }) => <g {...props}>{children}</g>,
    circle: ({
      animate,
      transition,
      ...props
    }: React.SVGAttributes<SVGCircleElement> & {
      animate?: unknown;
      transition?: unknown;
    }) => <circle {...props} />,
    path: ({
      animate,
      transition,
      ...props
    }: React.SVGAttributes<SVGPathElement> & {
      animate?: unknown;
      transition?: unknown;
    }) => <path {...props} />,
    div: ({
      animate,
      transition,
      children,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & {
      children?: React.ReactNode;
      animate?: unknown;
      transition?: unknown;
    }) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

// Mock next-intl — panel views call useTranslations without a provider in tests.
mock.module('next-intl', () => ({
  useTranslations: (_ns: string) => (key: string) => key,
}));

// Mock the Link component from @/i18n/navigation used in QuotaExhaustedView.
mock.module('@/i18n/navigation', () => ({
  Link: ({
    children,
    href,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    children?: React.ReactNode;
  }) => <a href={href} {...props}>{children}</a>,
}));

// ─── Imports resolved after mock.module() hoisting ────────────────────────────

import { RETENTION_DAYS } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { closeConversationData } from '@/features/ai-assistant/data/close-conversation.data';
import { findOrCreateConversationData } from '@/features/ai-assistant/data/find-or-create-conversation.data';
import { incrementCallsUsedData } from '@/features/ai-assistant/data/increment-calls-used.data';
import { checkQuotaService } from '@/features/ai-assistant/services/check-quota.service';
import { evictConversationsService } from '@/features/ai-assistant/services/evict-conversations.service';
import { ConversationFullView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-full-view';
import { QuotaExhaustedView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/quota-exhausted-view';
import { prisma } from '@/lib/prisma';

// ─── DB Test Fixtures ─────────────────────────────────────────────────────────

const TEST_EMAIL = 'ai-integration-test@example.com';
const TEST_SUPABASE_ID = 'ai-integration-test-supabase-001';
const TEST_SUBDOMAIN = 'ai-integration-test-store-001';

let testUserId: string;
let testStoreId: string;

beforeAll(async () => {
  // Clean up any data leftover from a previous failed run before creating fixtures.
  await prisma.aiConversation.deleteMany({
    where: { store: { subdomain: TEST_SUBDOMAIN } },
  });
  await prisma.aiUsage.deleteMany({
    where: { user: { email: TEST_EMAIL } },
  });
  await prisma.store.deleteMany({ where: { subdomain: TEST_SUBDOMAIN } });
  await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });

  const user = await prisma.user.create({
    data: {
      email: TEST_EMAIL,
      username: 'ai-integration-test-user',
      supabaseId: TEST_SUPABASE_ID,
    },
  });
  testUserId = user.id;

  const store = await prisma.store.create({
    data: {
      name: 'AI Integration Test Store',
      subdomain: TEST_SUBDOMAIN,
      ownerId: testUserId,
    },
  });
  testStoreId = store.id;
});

afterAll(async () => {
  // Clean up in dependency order (child → parent).
  await prisma.aiConversation.deleteMany({ where: { userId: testUserId } });
  await prisma.aiUsage.deleteMany({ where: { userId: testUserId } });
  await prisma.store.deleteMany({ where: { id: testStoreId } });
  await prisma.user.deleteMany({ where: { id: testUserId } });
});

// Reset conversations and usage before every test to ensure full DB isolation.
// Non-DB tests (eviction unit tests and component tests) simply delete nothing.
beforeEach(async () => {
  await prisma.aiConversation.deleteMany({ where: { userId: testUserId } });
  await prisma.aiUsage.deleteMany({ where: { userId: testUserId } });
});

// ─── DB Integration Tests ─────────────────────────────────────────────────────

describe('closeConversationData', () => {
  /**
   * Test 1: closeConversationData sets closedAt to a non-null Date.
   *
   * A newly created conversation always has closedAt = null. After calling
   * closeConversationData the field must be a Date, making the conversation
   * eligible for eviction after the plan's retention window.
   */
  it('sets closedAt to a non-null Date on a previously open conversation', async () => {
    const conversation = await findOrCreateConversationData(testUserId, testStoreId);
    expect(conversation.closedAt).toBeNull();

    const closed = await closeConversationData(conversation.id);

    expect(closed.id).toBe(conversation.id);
    expect(closed.closedAt).toBeInstanceOf(Date);
  });
});

describe('findOrCreateConversationData — post-close', () => {
  /**
   * Test 2: After closing the current conversation findOrCreateConversationData
   * creates a brand-new open conversation rather than returning the closed one.
   *
   * This verifies the critical path that allows users to start a fresh chat
   * after the 100-message soft cap is hit or an eviction closes the old thread.
   */
  it('creates a new open conversation when the existing one is closed', async () => {
    // Create and immediately close a conversation.
    const first = await findOrCreateConversationData(testUserId, testStoreId);
    await closeConversationData(first.id);

    // findOrCreateConversationData must now return a different (newly created) record.
    const second = await findOrCreateConversationData(testUserId, testStoreId);

    expect(second.id).not.toBe(first.id);
    expect(second.closedAt).toBeNull();
  });
});

describe('checkQuotaService + incrementCallsUsedData — end-to-end', () => {
  /**
   * Test 3: checkQuotaService upserts the AiUsage record (via getAiUsageData),
   * then incrementCallsUsedData can immediately increment it without the caller
   * needing to pre-create the record.
   *
   * This mirrors the Route Handler flow: check quota (creates usage row) →
   * stream response → increment calls on finish. Verifies both steps succeed
   * even when no AiUsage row exists at the start of the request.
   */
  it('creates the AiUsage record via checkQuotaService then increments it successfully', async () => {
    // Step 1: checkQuotaService upserts the AiUsage record (callsUsed = 0).
    const status = await checkQuotaService({ userId: testUserId, planType: 'FREE' });
    expect(status.allowed).toBe(true);
    expect(status.used).toBe(0);

    // Step 2: incrementCallsUsedData must succeed because the record now exists.
    const updated = await incrementCallsUsedData(testUserId);
    expect(updated.userId).toBe(testUserId);
    expect(updated.callsUsed).toBe(1);
  });
});

// ─── evictConversationsService Unit Tests (mocked data layer) ─────────────────

describe('evictConversationsService', () => {
  // Reset mutable mock state before every eviction test so they are independent.
  beforeEach(() => {
    mockEvictableResults = [];
    capturedRetentionDays.length = 0;
    deletedConversationIds.length = 0;
  });

  /**
   * Test 4: evictConversationsService calls deleteConversationData once per
   * candidate conversation returned by listEvictableConversationsData.
   *
   * The service iterates all three plans; each plan call returns the same two
   * candidates here, producing 6 total deletions. The key assertion is that
   * delete is called for every candidate and the evicted count matches.
   */
  it('calls deleteConversationData for each candidate and returns the correct evicted count', async () => {
    const candidates = [
      { id: 'conv-evict-1', userId: 'u1', storeId: 's1', closedAt: new Date(), createdAt: new Date(), updatedAt: new Date() },
      { id: 'conv-evict-2', userId: 'u1', storeId: 's1', closedAt: new Date(), createdAt: new Date(), updatedAt: new Date() },
    ];

    // The service calls listEvictableConversationsData once per plan (3 plans).
    // Setting the shared variable means every plan call returns the same 2 candidates.
    mockEvictableResults = candidates;

    const { evicted } = await evictConversationsService();

    // 3 plans × 2 candidates = 6 total deletions
    expect(deletedConversationIds.length).toBe(6);
    expect(evicted).toBe(6);
    expect(deletedConversationIds).toContain('conv-evict-1');
    expect(deletedConversationIds).toContain('conv-evict-2');
  });

  /**
   * Test 5: evictConversationsService returns { evicted: 0 } when
   * listEvictableConversationsData returns an empty array for all plans.
   */
  it('returns evicted: 0 when no evictable conversations are found', async () => {
    // mockEvictableResults is already [] from the beforeEach reset.

    const { evicted } = await evictConversationsService();

    expect(evicted).toBe(0);
    expect(deletedConversationIds).toHaveLength(0);
  });

  /**
   * Test 6: evictConversationsService passes the correct retention days to
   * listEvictableConversationsData for each billing plan.
   *
   * Verifies that the service reads RETENTION_DAYS constants correctly
   * (FREE=7, PRO=30, ENTERPRISE=90) and forwards each value to the data query.
   */
  it('passes the correct retention days per plan to listEvictableConversationsData', async () => {
    // mockEvictableResults is [] — no deletions needed, just capture args.

    await evictConversationsService();

    // One call per plan type defined in RETENTION_DAYS (FREE, PRO, ENTERPRISE).
    expect(capturedRetentionDays).toHaveLength(Object.keys(RETENTION_DAYS).length);
    expect(capturedRetentionDays).toContain(RETENTION_DAYS.FREE);        // 7
    expect(capturedRetentionDays).toContain(RETENTION_DAYS.PRO);         // 30
    expect(capturedRetentionDays).toContain(RETENTION_DAYS.ENTERPRISE);  // 90
  });
});

// ─── Panel View Component Tests ───────────────────────────────────────────────

describe('QuotaExhaustedView', () => {
  /**
   * Test 7: QuotaExhaustedView renders LanzatitoMascot in the "error" state.
   *
   * When a user's monthly quota is exhausted the panel must show the mascot
   * in the error state to communicate the blocked condition visually.
   */
  it('renders LanzatitoMascot with data-state="error"', () => {
    const { container } = render(<QuotaExhaustedView />);

    const mascot = container.querySelector('[data-testid="lanzatito-mascot"]');
    expect(mascot).toBeTruthy();
    expect(mascot?.getAttribute('data-state')).toBe('error');
  });

  /**
   * Test 8: QuotaExhaustedView renders a link that leads to the billing/
   * upgrade path so users can immediately act on the quota limit.
   */
  it('renders an upgrade link pointing to the billing page', () => {
    const { container } = render(<QuotaExhaustedView />);

    // The view renders a Link (mocked as <a>) to the billing upgrade page.
    const link = container.querySelector('a');
    expect(link).toBeTruthy();
    expect(link?.getAttribute('href')).toContain('billing');
  });
});

describe('ConversationFullView', () => {
  /**
   * Test 9: ConversationFullView renders LanzatitoMascot in the "listo" state.
   *
   * Reaching the 100-message soft cap is a positive completion event, so the
   * mascot shows the done/happy state rather than error.
   */
  it('renders LanzatitoMascot with data-state="listo"', () => {
    const { container } = render(<ConversationFullView onStartNew={() => {}} />);

    const mascot = container.querySelector('[data-testid="lanzatito-mascot"]');
    expect(mascot).toBeTruthy();
    expect(mascot?.getAttribute('data-state')).toBe('listo');
  });

  /**
   * Test 10: ConversationFullView calls onStartNew when the CTA button is clicked.
   *
   * Verifies the critical UX flow: the user sees the "conversation full" notice,
   * clicks "start new conversation", and the parent hook resets the conversation.
   */
  it('calls onStartNew when the start-new-conversation button is clicked', () => {
    let called = false;
    const onStartNew = () => { called = true; };

    const { container } = render(<ConversationFullView onStartNew={onStartNew} />);

    // The view renders a single Button — click it.
    const button = container.querySelector('button') as HTMLButtonElement;
    expect(button).toBeTruthy();

    act(() => {
      fireEvent.click(button);
    });

    expect(called).toBe(true);
  });
});

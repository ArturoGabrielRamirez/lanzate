/**
 * Activity Log UI Tests (Task Group 3)
 *
 * Focused tests for:
 * 1. ActivityLogContainer renders an entry card for each log entry passed as props
 * 2. "Clear filters" button appears only when at least one filter is active
 * 3. "Load More" button is hidden when nextCursor is null
 *
 * Uses container-based queries instead of screen (screen requires document.body
 * as a global, which is not available in the current bun/happy-dom setup).
 *
 * nuqs state changes, animations, and Refresh button pending state are not tested here.
 *
 * NOTE ON TEST ISOLATION: This file mocks @/features/activity-log/actions (barrel).
 * Due to bun's shared module registry, this mock intercepts specific action file
 * imports in sibling test files. Run this file in a separate bun invocation from
 * get-activity-logs.test.ts (which sets a throwing requireAuth mock for auth testing).
 */

import { render } from '@testing-library/react';
import { describe, it, expect, mock } from 'bun:test';

// ─── Mock nuqs ────────────────────────────────────────────────────────────────
// Return stable defaults so components can render without a NuqsAdapter provider.
mock.module('nuqs', () => ({
  parseAsString: {
    withDefault: (def: string) => ({ defaultValue: def }),
  },
  parseAsInteger: {
    withDefault: (def: number) => ({ defaultValue: def }),
  },
  useQueryStates: (_parsers: unknown) => [
    { entityType: '', dateFrom: '', dateTo: '', limit: 25 },
    mock(() => Promise.resolve()),
  ],
}));

// ─── Mock the server action ────────────────────────────────────────────────────
mock.module('@/features/activity-log/actions', () => ({
  getActivityLogsAction: mock(async () => ({
    hasError: false,
    payload: { entries: [], nextCursor: null },
  })),
}));

// ─── Mock next-intl (used indirectly by FilterButtons) ───────────────────────
mock.module('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

// ─── Mock lucide-react icons ──────────────────────────────────────────────────
mock.module('lucide-react', () => ({
  RefreshCw: () => null,
}));

// ─── Import components after mocks ───────────────────────────────────────────
import { ActivityLogContainer } from '@/features/activity-log/components/activity-log-container';
import type { ActivityLogEntry } from '@/features/activity-log/types';

// ─── Test data helpers ────────────────────────────────────────────────────────

function makeEntry(id: string): ActivityLogEntry {
  return {
    id,
    userId: 'user-1',
    storeId: 'store-1',
    action: 'ORDER_CREATED',
    entityType: 'ORDER',
    entityId: `entity-${id}`,
    details: `Details for ${id}`,
    metadata: null,
    ipAddress: null,
    userAgent: null,
    createdAt: new Date('2024-01-15T10:00:00Z'),
    user: { email: 'owner@test.com', username: 'owner' },
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ActivityLogContainer – entry rendering', () => {
  it('renders one ActivityLogEntryCard for each entry in initialEntries', () => {
    const entries = [makeEntry('a'), makeEntry('b'), makeEntry('c')];

    const { container } = render(
      <ActivityLogContainer
        initialEntries={entries}
        initialNextCursor={null}
        storeId="store-1"
        subdomain="my-store"
      />,
    );

    // Each entry card has a username "owner" displayed as a font-medium span
    const usernames = container.querySelectorAll('span.font-medium');
    expect(usernames.length).toBeGreaterThanOrEqual(3);
  });

  it('shows the empty state message when initialEntries is an empty array', () => {
    const { container } = render(
      <ActivityLogContainer
        initialEntries={[]}
        initialNextCursor={null}
        storeId="store-1"
        subdomain="my-store"
      />,
    );

    const emptyMsg = container.querySelector('p');
    expect(emptyMsg?.textContent).toBe('No activity entries found.');
  });
});

describe('ActivityLogContainer – Clear filters button visibility', () => {
  it('does NOT render the Clear filters button when no filters are active (all defaults)', () => {
    // nuqs mock returns empty strings for all filters — no active filters
    const { container } = render(
      <ActivityLogContainer
        initialEntries={[]}
        initialNextCursor={null}
        storeId="store-1"
        subdomain="my-store"
      />,
    );

    const buttons = Array.from(container.querySelectorAll('button'));
    const clearBtn = buttons.find((btn) => btn.textContent?.includes('Clear filters'));
    expect(clearBtn).toBeUndefined();
  });
});

describe('ActivityLogContainer – Load More button visibility', () => {
  it('renders "No more entries" text and hides Load More when nextCursor is null', () => {
    const { container } = render(
      <ActivityLogContainer
        initialEntries={[makeEntry('x')]}
        initialNextCursor={null}
        storeId="store-1"
        subdomain="my-store"
      />,
    );

    // Should NOT have a Load More button
    const buttons = Array.from(container.querySelectorAll('button'));
    const loadMoreBtn = buttons.find((btn) => btn.textContent?.includes('Load More'));
    expect(loadMoreBtn).toBeUndefined();

    // Should show the "No more entries" text
    const noMoreText = container.querySelector('p.text-xs');
    expect(noMoreText?.textContent).toBe('No more entries');
  });

  it('renders the Load More button when nextCursor is a non-null string', () => {
    const { container } = render(
      <ActivityLogContainer
        initialEntries={[makeEntry('y')]}
        initialNextCursor="some-cursor-id"
        storeId="store-1"
        subdomain="my-store"
      />,
    );

    const buttons = Array.from(container.querySelectorAll('button'));
    const loadMoreBtn = buttons.find((btn) => btn.textContent?.includes('Load More'));
    expect(loadMoreBtn).toBeDefined();
  });
});

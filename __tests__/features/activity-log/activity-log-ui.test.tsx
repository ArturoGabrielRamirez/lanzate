/**
 * Activity Log UI Tests
 *
 * Focused tests for ActivityLogContainer, the paginated list of a store's activity:
 * 1. It renders a row for each log entry passed as props
 * 2. It shows the empty state when there are no entries
 * 3. It shows the pagination with the total it receives
 *
 * It renders with the real Spanish messages and nuqs' testing adapter (see the render helper), so
 * nothing in this file mocks nuqs, next-intl or the actions: those mocks are global in bun and
 * leak into every test file that runs after this one.
 */

import { describe, it, expect } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { ActivityLogContainer } from '@/features/activity-log/components/activity-log-container';
import { ACTIVITY_LOG_DEFAULTS } from '@/features/activity-log/constants';
import type { ActivityLogEntry } from '@/features/activity-log/types';
import messages from '@/messages/es.json';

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
    user: { email: 'owner@test.com', username: 'owner', isAnonymized: false },
    entityName: null,
  };
}

describe('ActivityLogContainer – entry rendering', () => {
  it('renders a row for each entry in initialEntries', () => {
    const entries = [makeEntry('a'), makeEntry('b'), makeEntry('c')];

    const { container } = render(
      <ActivityLogContainer initialEntries={entries} initialTotal={3} page={1} pageSize={10} subdomain="my-store" />,
    );

    const text = container.textContent ?? '';
    expect(text).toContain('Details for a');
    expect(text).toContain('Details for b');
    expect(text).toContain('Details for c');
  });

  it('shows the empty state when initialEntries is an empty array', () => {
    const { container } = render(
      <ActivityLogContainer initialEntries={[]} initialTotal={0} page={1} pageSize={10} subdomain="my-store" />,
    );

    expect(container.textContent).toContain(messages.activityLog.emptyTitle);
  });
});

describe('ActivityLogContainer – pagination', () => {
  it('shows how many entries the current page holds out of the total', () => {
    const { container } = render(
      <ActivityLogContainer
        initialEntries={[makeEntry('x')]}
        initialTotal={100}
        page={1}
        pageSize={ACTIVITY_LOG_DEFAULTS.PAGE_SIZE}
        subdomain="my-store"
      />,
    );

    expect(container.textContent).toContain(`Mostrando 1 a ${ACTIVITY_LOG_DEFAULTS.PAGE_SIZE} de 100`);
  });
});

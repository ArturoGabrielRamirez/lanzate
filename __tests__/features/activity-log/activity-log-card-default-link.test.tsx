/**
 * ActivityLogCardDefault – "view detail" link
 *
 * The link opens an admin screen of a store. The public profile shows activity to visitors and has no
 * store to open (it used to pass an empty subdomain and the link went to /stores/products/<id>, a 404),
 * so without a subdomain the card must have no link at all.
 */

import { describe, it, expect } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { ActivityLogCardDefault } from '@/features/activity-log/components/activity-log-card-default';
import type { ActivityLogEntry } from '@/features/activity-log/types';

const entry: ActivityLogEntry = {
  id: 'a',
  userId: 'user-1',
  storeId: 'store-1',
  action: 'ORDER_CREATED',
  entityType: 'PRODUCT',
  entityId: 'product-1',
  details: 'Details',
  metadata: null,
  ipAddress: null,
  userAgent: null,
  createdAt: new Date('2024-01-15T10:00:00Z'),
  user: { email: 'owner@test.com', username: 'owner', isAnonymized: false },
  entityName: null,
};

describe('ActivityLogCardDefault – detail link', () => {
  it('links to the product of the store when it has a subdomain', () => {
    const { container } = render(<ActivityLogCardDefault entry={entry} subdomain="my-store" />);

    const hrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs.some((h) => h?.endsWith('/stores/my-store/products/product-1'))).toBe(true);
  });

  it('has no link without a subdomain (public profile)', () => {
    const { container } = render(<ActivityLogCardDefault entry={entry} />);

    expect(container.querySelectorAll('a').length).toBe(0);
  });
});

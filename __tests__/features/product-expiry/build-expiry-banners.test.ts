/**
 * Banners of the expiry page (products/expiry)
 *
 * Covers:
 * - nothing to say → no banner
 * - expired lots (destructive), lots about to expire (warning) and reports waiting for approval
 *   (info, with the way to the reports page), always in that order
 * - the reports banner keeps the wording of the old notice: "approve" only to who can approve
 * - the translator is applied (texts, not raw keys)
 */

import { describe, expect, it } from 'bun:test';

import { buildExpiryBanners } from '@/features/product-expiry/utils/build-expiry-banners';

const NONE = { expiredCount: 0, nearExpiryCount: 0, pendingReportsCount: 0, canApprove: true, subdomain: 'tienda' };

describe('buildExpiryBanners', () => {
  it('is empty when there is nothing to say', () => {
    expect(buildExpiryBanners(NONE)).toEqual([]);
  });

  it('with expired lots and pending reports gives both, expired first', () => {
    const banners = buildExpiryBanners({ ...NONE, expiredCount: 2, pendingReportsCount: 3 });

    expect(banners.map((banner) => banner.variant)).toEqual(['destructive', 'info']);
  });

  it('orders expired, about to expire and pending reports', () => {
    const banners = buildExpiryBanners({ ...NONE, expiredCount: 1, nearExpiryCount: 4, pendingReportsCount: 1 });

    expect(banners.map((banner) => banner.variant)).toEqual(['destructive', 'warning', 'info']);
  });

  it('points the pending reports banner to the reports page filtered on the pending ones (no locale prefix)', () => {
    const [banner] = buildExpiryBanners({ ...NONE, pendingReportsCount: 2 });

    expect(banner.action?.href).toBe('/stores/tienda/products/expiry/reports?status=PENDING');
  });

  it('asks who can approve to review, and only offers to follow them to who cannot', () => {
    const t = (key: string) => `T:${key}`;
    const [approver] = buildExpiryBanners({ ...NONE, pendingReportsCount: 2 }, t);
    const [other] = buildExpiryBanners({ ...NONE, pendingReportsCount: 2, canApprove: false }, t);

    expect(approver.message).toBe('T:pendingNotice.canApprove');
    expect(approver.action?.label).toBe('T:pendingNotice.review');
    expect(other.message).toBe('T:pendingNotice.waiting');
    expect(other.action?.label).toBe('T:pendingNotice.view');
  });

  it('applies the translator it gets, with the counts', () => {
    const seen: { key: string; values?: { count: number } }[] = [];
    const t = (key: string, values?: { count: number }) => {
      seen.push({ key, values });
      return `T:${key}`;
    };

    const [expired, near] = buildExpiryBanners({ ...NONE, expiredCount: 2, nearExpiryCount: 5 }, t);

    expect(expired.title).toBe('T:banners.expiredTitle');
    expect(expired.message).toBe('T:banners.expiredMessage');
    expect(near.title).toBe('T:banners.nearExpiryTitle');
    expect(near.message).toBe('T:banners.nearExpiryMessage');
    expect(seen.find((entry) => entry.key === 'banners.expiredMessage')?.values).toEqual({ count: 2 });
    expect(seen.find((entry) => entry.key === 'banners.nearExpiryMessage')?.values).toEqual({ count: 5 });
  });
});

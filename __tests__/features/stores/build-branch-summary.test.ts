/**
 * buildBranchSummary
 *
 * Props of the DetailSummaryCard of the branch detail page: store in the strip, name and address,
 * open/archived/main badges, optional facts (hours, channels, phone, email, payment methods) and
 * the stock figure.
 */

import { describe, expect, it } from 'bun:test';

import type { DetailMetaItem } from '@/features/global/types/detail-summary-card.types';
import type { SerializedBranch } from '@/features/stores/types/branch';
import type { BranchStockSummaryData } from '@/features/stores/types/branch-detail.types';
import { buildBranchSummary } from '@/features/stores/utils/build-branch-summary';

const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key}:${JSON.stringify(values)}` : key;

const stock: BranchStockSummaryData = { totalUnits: 1240, distinctProducts: 86, lowStockItems: 4, outOfStockItems: 1 };

function makeBranch(overrides: Partial<Record<string, unknown>> = {}): SerializedBranch {
  return {
    name: 'Lo de Mauri',
    address: 'Av. Corrientes 1234, CABA',
    phone: '11 5555-1234',
    email: 'mauri@lanzate.com',
    isMain: true,
    deletedAt: null,
    supportsPickup: true,
    supportsDelivery: true,
    openingHours: { isOpen24Hours: true, schedules: [] },
    ...overrides,
  } as unknown as SerializedBranch;
}

const build = (branch: SerializedBranch, paymentMethodCount = 4, stockSummary = stock) =>
  buildBranchSummary({ branch, storeName: 'Acme Store', stockSummary, paymentMethodCount }, t);

const visibleMeta = (meta: unknown[] | undefined) =>
  (meta ?? []).filter((m): m is DetailMetaItem => Boolean(m) && !(m as DetailMetaItem).hidden);

const visibleValues = (meta: unknown[] | undefined) => visibleMeta(meta).map((m) => m.value);

describe('buildBranchSummary', () => {
  it('fills the strip, the title and the address', () => {
    const summary = build(makeBranch());
    expect(summary.tag).toBe('detail.summary.tag');
    expect(summary.title).toBe('Lo de Mauri');
    expect(summary.subtitle).toBe('Av. Corrientes 1234, CABA');
    expect(JSON.stringify(summary.rev)).toContain('Acme Store');
  });

  it('uses the no-address text when the branch has no address', () => {
    expect(build(makeBranch({ address: null })).subtitle).toBe('noAddress');
  });

  it('shows open now and main as badges', () => {
    expect(build(makeBranch()).badges).toEqual([
      { label: 'detail.openNow', variant: 'success' },
      { label: 'detail.mainBranchBadge', variant: 'muted' },
    ]);
  });

  it('shows closed now (and no main badge) for a closed secondary branch', () => {
    const summary = build(makeBranch({ isMain: false, openingHours: null }));
    expect(summary.badges).toEqual([{ label: 'detail.closedNow', variant: 'outline' }]);
  });

  it('an archived branch shows only the archived badge and no stock figure', () => {
    const summary = build(makeBranch({ deletedAt: new Date(), isMain: false }));
    expect(summary.badges).toEqual([{ label: 'detail.archivedBadge', variant: 'outline' }]);
    expect(summary.figures).toEqual([]);
  });

  it('shows hours, channels, phone, email and payment methods when they exist', () => {
    const values = visibleValues(build(makeBranch()).meta);
    expect(values).toEqual([
      'hours.open24Hours',
      'detail.channelPickup · detail.channelDelivery',
      '11 5555-1234',
      'mauri@lanzate.com',
      'detail.summary.paymentMethods:{"count":4}',
    ]);
  });

  it('says so, muted, for what the branch does not have', () => {
    const meta = visibleMeta(
      build(
        makeBranch({ phone: null, email: null, supportsPickup: false, supportsDelivery: false, openingHours: null }),
        0,
      ).meta,
    );
    expect(meta.map((m) => m.value)).toEqual([
      'hours.noSchedule',
      'detail.summary.noChannels',
      'noPhone',
      'detail.summary.noEmail',
      'detail.summary.noPaymentMethods',
    ]);
    expect(meta.every((m) => m.muted === true)).toBe(true);
  });

  it('does not grey what the branch has', () => {
    expect(visibleMeta(build(makeBranch()).meta).some((m) => m.muted)).toBe(false);
  });

  it('shows the stock with a caption of products, low and out', () => {
    const [figure] = build(makeBranch()).figures ?? [];
    expect(figure.label).toBe('detail.summary.stockLabel');
    expect(figure.value).toBe((1240).toLocaleString('es-AR'));
    expect(figure.suffix).toBe('u.');
    expect(figure.caption).toBe('detail.summary.stockCaption:{"products":86,"low":4,"out":1}');
  });
});

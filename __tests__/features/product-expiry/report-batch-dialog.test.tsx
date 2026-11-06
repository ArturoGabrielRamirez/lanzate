/**
 * ReportBatchDialog Tests
 *
 * The report dialog says what reporting does before anyone sends it: the stock does not change
 * until the report is approved, and under the type picked it says what approving it will do
 * (deduct the stock, wait for the supplier's credit, replace the batch...).
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));
mock.module('@/features/product-expiry/actions/report-batch-for-review.action', () => ({
  reportBatchForReviewAction: async () => ({ hasError: false }),
}));
mock.module('@/features/product-expiry/actions/update-batch-adjustment-report.action', () => ({
  updateBatchAdjustmentReportAction: async () => ({ hasError: false }),
}));

const { ReportBatchDialog } = await import('@/features/product-expiry/components/report-batch-dialog');
const { REPORT_TYPE_DESCRIPTION_KEYS } = await import('@/features/product-expiry/constants/defaults');
const { default: messages } = await import('@/messages/es.json');

afterEach(cleanup);

const batch = { id: 'b1', quantity: 12, variant: { cost: 10, price: 20 }, product: { variants: [] } } as never;

describe('ReportBatchDialog', () => {
  it('says the stock does not change until the report is approved', () => {
    render(<ReportBatchDialog batch={batch} subdomain="shop" open onOpenChange={() => {}} />);

    expect(screen.getByText(/Hasta que se apruebe, el stock no cambia/)).toBeDefined();
  });

  it('says what approving the picked type does, starting with the total loss', () => {
    render(<ReportBatchDialog batch={batch} subdomain="shop" open onOpenChange={() => {}} />);

    expect(screen.getByText('Mientras esté pendiente, el lote no se vende. Al aprobarse, queda en 0 y se descuenta del stock.')).toBeDefined();
  });

  it('has a sentence in Spanish for every type of report', () => {
    const report = messages.store.productExpiry.report as Record<string, string>;

    for (const key of Object.values(REPORT_TYPE_DESCRIPTION_KEYS)) {
      const text = report[key.replace('report.', '')];
      expect(typeof text).toBe('string');
      expect(text.length).toBeGreaterThan(10);
    }
  });
});

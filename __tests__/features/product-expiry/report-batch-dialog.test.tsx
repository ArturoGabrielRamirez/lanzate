/**
 * ReportBatchDialog Tests
 *
 * The report dialog says what reporting does before anyone sends it: the stock does not change
 * until the report is approved, but most types take the lot out of sale while pending; under the
 * type picked it says what approving it will do (deduct the stock, wait for the supplier's credit,
 * replace the batch...). A new report starts with no type, so nobody sends a "total loss" by
 * accident, and only who filed a report is offered to withdraw it.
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
mock.module('@/features/product-expiry/actions/reject-batch-adjustment.action', () => ({
  rejectBatchAdjustmentAction: async () => ({ hasError: false }),
}));
mock.module('@/features/product-expiry/actions/withdraw-batch-report.action', () => ({
  withdrawBatchReportAction: async () => ({ hasError: false }),
}));

const { ReportBatchDialog } = await import('@/features/product-expiry/components/report-batch-dialog');
const { ExpiryPermissionsProvider } = await import('@/features/product-expiry/components/expiry-permissions-provider');
const { REPORT_TYPE_DESCRIPTION_KEYS } = await import('@/features/product-expiry/constants/defaults');
const { default: messages } = await import('@/messages/es.json');

afterEach(cleanup);

const batch = { id: 'b1', quantity: 12, variant: { cost: 10, price: 20 }, product: { variants: [] } } as never;

// A pending total-loss report filed by the employee "u-reporter"
const pendingReport = {
  id: 'adj1',
  batchId: 'b1',
  type: 'PERDIDA_TOTAL',
  status: 'PENDING',
  reason: 'Se rompió la cadena de frío',
  costAmount: 120,
  reportedById: 'u-reporter',
  createdAt: '2026-11-01T10:00:00.000Z',
  approvedAt: null,
} as never;

function renderEdit(currentUserId: string | null) {
  return render(
    <ExpiryPermissionsProvider canReport canApprove={false} currentUserId={currentUserId}>
      <ReportBatchDialog batch={batch} subdomain="shop" open onOpenChange={() => {}} existingAdjustment={pendingReport} />
    </ExpiryPermissionsProvider>,
  );
}

describe('ReportBatchDialog', () => {
  it('says the stock does not change until approved, but the lot may stop selling meanwhile', () => {
    render(<ReportBatchDialog batch={batch} subdomain="shop" open onOpenChange={() => {}} />);

    expect(screen.getByText(/El stock no cambia hasta que se apruebe, pero según el tipo el lote deja de venderse/)).toBeDefined();
  });

  it('starts a new report with no type picked, and cannot be sent until one is', () => {
    render(<ReportBatchDialog batch={batch} subdomain="shop" open onOpenChange={() => {}} />);

    expect(screen.getByText('Elegí qué le pasó al lote')).toBeDefined();
    expect(screen.queryByText(/Mientras esté pendiente/)).toBeNull();
    expect((screen.getByRole('button', { name: /Enviar|Reportar/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('says what approving the type of the report does when editing it', () => {
    renderEdit('u-reporter');

    expect(screen.getByText('Mientras esté pendiente, el lote no se vende. Al aprobarse, queda en 0 y se descuenta del stock.')).toBeDefined();
  });

  it('offers "Retirar reporte" to who filed the report', () => {
    renderEdit('u-reporter');

    expect(screen.getByRole('button', { name: /Retirar reporte/ })).toBeDefined();
  });

  it('does not offer "Retirar reporte" to another employee, nor without a signed-in user', () => {
    renderEdit('u-colleague');
    expect(screen.queryByRole('button', { name: /Retirar reporte/ })).toBeNull();
    cleanup();

    renderEdit(null);
    expect(screen.queryByRole('button', { name: /Retirar reporte/ })).toBeNull();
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

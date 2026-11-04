/**
 * BillingHistoryPage Component Tests
 *
 * Tests the pieces of the billing history page for:
 * - The payments table: column headers, one row per payment, status badges, empty state
 * - The status filter: its options, and the URL update when one is clicked
 * - Pagination: previous and next, disabled at the ends
 * - Invoice download: the button opens the invoice of its own row
 *
 * It renders with the real Spanish messages and nuqs' testing adapter (see the render helper), so
 * nothing here mocks next-intl or nuqs: those mocks are global in bun and leak into every test
 * file that runs after this one.
 *
 * Priority: HIGH - Core billing feature page
 */

import { describe, it, expect, afterEach, mock, beforeEach } from 'bun:test';

import { render, fireEvent, cleanup, waitFor } from '@/__tests__/helpers/render-with-intl';
import { BillingFilters } from '@/features/billing/components/billing-filters';
import { BillingHistoryTable } from '@/features/billing/components/billing-history-table';
import type { Payment, PaymentStatus } from '@/features/billing/types/billing';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import messages from '@/messages/es.json';

const billing = messages.billing;

// Mock window.open for invoice download tests
const mockWindowOpen = mock(() => {});

// Store original window.open
let originalWindowOpen: typeof window.open;

beforeEach(() => {
  originalWindowOpen = window.open;
  (window as Window & typeof globalThis).open = mockWindowOpen as unknown as typeof window.open;
  mockWindowOpen.mockClear();
});

afterEach(() => {
  cleanup();
  window.open = originalWindowOpen;
});

// Midday UTC so the date shows the same day in every time zone
const createMockPayment = (overrides: Partial<Omit<Payment, 'amount'>> & { amount?: number } = {}): Payment => ({
  id: `payment-${Math.random().toString(36).substr(2, 9)}`,
  subscriptionId: 'sub-123',
  mercadopagoPaymentId: `mp-${Math.random().toString(36).substr(2, 9)}`,
  amount: 10000,
  currency: 'ARS',
  status: 'APPROVED' as PaymentStatus,
  paidAt: new Date('2026-01-15T12:00:00Z'),
  createdAt: new Date('2026-01-15T12:00:00Z'),
  updatedAt: new Date('2026-01-15T12:00:00Z'),
  cuit: null,
  ivaAmount: null,
  netAmount: null,
  caeCode: null,
  ...overrides,
} as unknown as Payment);

const mockPayments: Payment[] = [
  createMockPayment({
    id: 'payment-1',
    mercadopagoPaymentId: 'mp-001',
    amount: 10000,
    status: 'APPROVED',
    paidAt: new Date('2026-01-15T12:00:00Z'),
  }),
  createMockPayment({
    id: 'payment-2',
    mercadopagoPaymentId: 'mp-002',
    amount: 10000,
    status: 'PENDING',
    paidAt: new Date('2026-01-10T12:00:00Z'),
  }),
  createMockPayment({
    id: 'payment-3',
    mercadopagoPaymentId: 'mp-003',
    amount: 10000,
    status: 'REFUNDED',
    paidAt: new Date('2026-01-05T12:00:00Z'),
  }),
];

describe('BillingHistoryPage', () => {
  describe('Payment Data Table Rendering', () => {
    it('should render the column headers, the dates and the payment ids', () => {
      const { getByText } = render(
        <BillingHistoryTable payments={mockPayments} emptyMessage="No hay pagos registrados" />
      );

      // The table has three columns: date (with the payment id and the amount), status and actions
      expect(getByText(billing.table.dateHeader)).toBeDefined();
      expect(getByText(billing.table.statusHeader)).toBeDefined();
      expect(getByText(billing.table.actionsHeader)).toBeDefined();

      expect(getByText('15/01/2026')).toBeDefined();
      expect(getByText('10/01/2026')).toBeDefined();
      expect(getByText('05/01/2026')).toBeDefined();

      expect(getByText('#mp-001')).toBeDefined();
      expect(getByText('#mp-002')).toBeDefined();
      expect(getByText('#mp-003')).toBeDefined();
    });

    it('should render a status badge for each payment', () => {
      const { getAllByText } = render(
        <BillingHistoryTable payments={mockPayments} emptyMessage="No hay pagos registrados" />
      );

      expect(getAllByText(billing.paymentStatus.approved).length).toBeGreaterThan(0);
      expect(getAllByText(billing.paymentStatus.pending).length).toBeGreaterThan(0);
      expect(getAllByText(billing.paymentStatus.refunded).length).toBeGreaterThan(0);
    });

    it('should display empty message when no payments', () => {
      const { getByText } = render(
        <BillingHistoryTable payments={[]} emptyMessage="No hay pagos registrados" />
      );

      expect(getByText('No hay pagos registrados')).toBeDefined();
    });
  });

  describe('Status Filter Behavior', () => {
    it('should render all filter options', () => {
      const { getByRole } = render(<BillingFilters />);

      expect(getByRole('button', { name: billing.filters.all })).toBeDefined();
      expect(getByRole('button', { name: billing.filters.approved })).toBeDefined();
      expect(getByRole('button', { name: billing.filters.pending })).toBeDefined();
      expect(getByRole('button', { name: billing.filters.refunded })).toBeDefined();
    });

    it('should put the status in the URL when a filter option is clicked', async () => {
      const onUrlUpdate = mock((_event: { queryString: string }) => {});

      const { getByRole } = render(<BillingFilters />, { nuqs: { onUrlUpdate } });

      fireEvent.click(getByRole('button', { name: billing.filters.approved }));

      await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
      expect(onUrlUpdate.mock.calls.at(-1)?.[0].queryString).toContain('status=APPROVED');
    });
  });

  describe('Pagination Navigation', () => {
    it('should navigate to next page when Next button is clicked', () => {
      const mockOnPageChange = mock(() => {});

      const { getAllByLabelText } = render(
        <ListPagination
          currentPage={1}
          pageSize={10}
          totalItems={30}
          onPageChange={mockOnPageChange}
          onPageSizeChange={() => {}}
        />
      );

      fireEvent.click(getAllByLabelText(messages.pagination.next)[0]);

      expect(mockOnPageChange).toHaveBeenCalledWith(2);
    });

    it('should navigate to previous page when Previous button is clicked', () => {
      const mockOnPageChange = mock(() => {});

      const { getAllByLabelText } = render(
        <ListPagination
          currentPage={2}
          pageSize={10}
          totalItems={30}
          onPageChange={mockOnPageChange}
          onPageSizeChange={() => {}}
        />
      );

      fireEvent.click(getAllByLabelText(messages.pagination.previous)[0]);

      expect(mockOnPageChange).toHaveBeenCalledWith(1);
    });

    it('should disable Previous button on first page', () => {
      const { getAllByLabelText } = render(
        <ListPagination
          currentPage={1}
          pageSize={10}
          totalItems={30}
          onPageChange={() => {}}
          onPageSizeChange={() => {}}
        />
      );

      const prevButton = getAllByLabelText(messages.pagination.previous)[0] as HTMLButtonElement;
      expect(prevButton.disabled).toBe(true);
    });

    it('should disable Next button on last page', () => {
      const { getAllByLabelText } = render(
        <ListPagination
          currentPage={3}
          pageSize={10}
          totalItems={30}
          onPageChange={() => {}}
          onPageSizeChange={() => {}}
        />
      );

      const nextButton = getAllByLabelText(messages.pagination.next)[0] as HTMLButtonElement;
      expect(nextButton.disabled).toBe(true);
    });
  });

  describe('Invoice Download', () => {
    it('should trigger invoice download when download button is clicked', async () => {
      const { getAllByLabelText } = render(
        <BillingHistoryTable payments={mockPayments} emptyMessage="No hay pagos registrados" />
      );

      // One download button per row
      const downloadButtons = getAllByLabelText(billing.table.downloadInvoice);
      expect(downloadButtons.length).toBe(3);

      fireEvent.click(downloadButtons[0]);

      await waitFor(() => {
        expect(mockWindowOpen).toHaveBeenCalledWith(
          `/api/billing/invoice/${mockPayments[0].id}`,
          '_blank'
        );
      });
    });
  });
});

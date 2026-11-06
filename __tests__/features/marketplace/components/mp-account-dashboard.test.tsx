/**
 * MP Account Dashboard Component Tests
 *
 * Verifies MpAccountBalanceCard and MpRecentPaymentsTable rendering, with the real Spanish
 * messages and the real BaseCard and Badge (see the render helper). Nothing here mocks next-intl
 * or the UI components: those mocks are global in bun and leak into every test file that runs
 * after this one.
 */

import { describe, it, expect } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { MpAccountBalanceCard } from '@/features/marketplace/components/mp-account-balance-card';
import { MpRecentPaymentsTable } from '@/features/marketplace/components/mp-recent-payments-table';
import type { MpAccountBalance, MpPaymentSummary } from '@/features/marketplace/types/marketplace.types';
import messages from '@/messages/es.json';

const paymentsTable = messages.store.marketplace.accountDashboard.paymentsTable;

const MOCK_BALANCE: MpAccountBalance = {
  available_balance: 1500.5,
  unavailable_balance: 200.0,
  total_amount: 1700.5,
  currency_id: 'ARS',
};

const MOCK_PAYMENTS: MpPaymentSummary[] = [
  { id: '1', date_created: '2026-10-01T10:00:00Z', date_approved: '2026-10-01T10:01:00Z', status: 'approved', status_detail: 'accredited', transaction_amount: 500, currency_id: 'ARS', payment_type_id: 'credit_card', payer: { email: 'juan@test.com' } },
  { id: '2', date_created: '2026-10-02T11:00:00Z', date_approved: null, status: 'pending', status_detail: 'pending_contingency', transaction_amount: 300, currency_id: 'ARS', payment_type_id: 'debit_card', payer: { email: 'maria@test.com' } },
  { id: '3', date_created: '2026-10-03T12:00:00Z', date_approved: null, status: 'rejected', status_detail: 'cc_rejected_bad_filled_card_number', transaction_amount: 100, currency_id: 'ARS', payment_type_id: 'credit_card', payer: null },
];

describe('MpAccountBalanceCard', () => {
  it('renders the available, pending, and total balance values formatted as currency', () => {
    const { container } = render(
      <MpAccountBalanceCard balance={MOCK_BALANCE} lastUpdated={new Date('2026-10-11T09:00:00Z')} />,
    );

    const content = container.textContent ?? '';
    expect(content).toContain('1.500,50');
    expect(content).toContain('200,00');
    expect(content).toContain('1.700,50');
  });

  it('renders without crashing when all balances are zero', () => {
    const zeroBalance = { available_balance: 0, unavailable_balance: 0, total_amount: 0, currency_id: 'ARS' };
    const { container } = render(
      <MpAccountBalanceCard balance={zeroBalance} lastUpdated={new Date('2026-10-11T09:00:00Z')} />,
    );

    expect(container.textContent).toContain('0');
  });
});

describe('MpRecentPaymentsTable', () => {
  it('renders one row per payment', () => {
    const { container } = render(<MpRecentPaymentsTable payments={MOCK_PAYMENTS} />);

    expect(container.querySelectorAll('tbody tr').length).toBe(MOCK_PAYMENTS.length);
  });

  it('shows empty state message when payments is empty', () => {
    const { container } = render(<MpRecentPaymentsTable payments={[]} />);

    expect(container.textContent).toContain(paymentsTable.empty);
    expect(container.querySelector('table')).toBeNull();
  });

  it('shows the status label of each payment', () => {
    const { container } = render(<MpRecentPaymentsTable payments={MOCK_PAYMENTS} />);

    const statuses = Array.from(container.querySelectorAll('tbody tr')).map((row) => row.querySelectorAll('td')[2]?.textContent);

    expect(statuses).toEqual([paymentsTable.status.approved, paymentsTable.status.pending, paymentsTable.status.rejected]);
  });

  it('shows dash when payer is null', () => {
    const payerlessPayment = [MOCK_PAYMENTS[2]];
    const { container } = render(<MpRecentPaymentsTable payments={payerlessPayment} />);

    expect(container.textContent).toContain('—');
  });
});

/**
 * MP Account Dashboard Component Tests
 *
 * Verifies MpAccountBalanceCard and MpRecentPaymentsTable rendering.
 * next-intl and BaseCard are mocked — no real translations or styles.
 */

import { render } from '@testing-library/react';
import { describe, it, expect, mock } from 'bun:test';

mock.module('next-intl', () => ({
  useTranslations: () => (key: string, args?: Record<string, unknown>) => {
    if (args?.time) return `Updated at ${args.time}`;
    return key;
  },
}));

mock.module('@/features/global/components/base-card', () => ({
  BaseCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  BaseCardHeader: ({ title }: { title: React.ReactNode }) => <div data-testid="card-header">{title}</div>,
  BaseCardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

mock.module('@/features/shadcn/components/ui/badge', () => ({
  Badge: ({ children, variant }: { children: React.ReactNode; variant?: string }) => (
    <span data-testid="badge" data-variant={variant}>{children}</span>
  ),
}));

import { MpAccountBalanceCard } from '@/features/marketplace/components/mp-account-balance-card';
import { MpRecentPaymentsTable } from '@/features/marketplace/components/mp-recent-payments-table';
import type { MpAccountBalance, MpPaymentSummary } from '@/features/marketplace/types/marketplace.types';

const MOCK_BALANCE: MpAccountBalance = {
  available_balance: 1500.5,
  unavailable_balance: 200.0,
  total_amount: 1700.5,
  currency_id: 'ARS',
};

const MOCK_PAYMENTS: MpPaymentSummary[] = [
  { id: 1, date_created: '2026-10-01T10:00:00Z', date_approved: '2026-10-01T10:01:00Z', status: 'approved', status_detail: 'accredited', transaction_amount: 500, currency_id: 'ARS', payment_type_id: 'credit_card', payer: { first_name: 'Juan', last_name: 'Perez', email: 'juan@test.com' } },
  { id: 2, date_created: '2026-10-02T11:00:00Z', date_approved: null, status: 'pending', status_detail: 'pending_contingency', transaction_amount: 300, currency_id: 'ARS', payment_type_id: 'debit_card', payer: { first_name: null, last_name: null, email: 'maria@test.com' } },
  { id: 3, date_created: '2026-10-03T12:00:00Z', date_approved: null, status: 'rejected', status_detail: 'cc_rejected_bad_filled_card_number', transaction_amount: 100, currency_id: 'ARS', payment_type_id: 'credit_card', payer: null },
];

describe('MpAccountBalanceCard', () => {
  it('renders the available, pending, and total balance values formatted as currency', () => {
    render(<MpAccountBalanceCard balance={MOCK_BALANCE} lastUpdated={new Date('2026-10-11T09:00:00Z')} />);

    const content = document.body.textContent ?? '';
    expect(content).toContain('1.500,50');
    expect(content).toContain('200,00');
    expect(content).toContain('1.700,50');
  });

  it('renders without crashing when all balances are zero', () => {
    const zeroBalance = { available_balance: 0, unavailable_balance: 0, total_amount: 0, currency_id: 'ARS' };
    render(<MpAccountBalanceCard balance={zeroBalance} lastUpdated={new Date('2026-10-11T09:00:00Z')} />);

    const content = document.body.textContent ?? '';
    expect(content).toContain('0');
  });
});

describe('MpRecentPaymentsTable', () => {
  it('renders one row per payment', () => {
    const { container } = render(<MpRecentPaymentsTable payments={MOCK_PAYMENTS} />);

    const badges = container.querySelectorAll('[data-testid="badge"]');
    expect(badges.length).toBeGreaterThanOrEqual(3);
  });

  it('shows empty state message when payments is empty', () => {
    const { container } = render(<MpRecentPaymentsTable payments={[]} />);

    expect(container.textContent).toContain('empty');
  });

  it('renders correct Badge variant for each status', () => {
    const { container } = render(<MpRecentPaymentsTable payments={MOCK_PAYMENTS} />);

    const badges = Array.from(container.querySelectorAll('[data-testid="badge"]'));
    const variants = badges.map((b) => b.getAttribute('data-variant'));

    expect(variants).toContain('default');
    expect(variants).toContain('secondary');
    expect(variants).toContain('destructive');
  });

  it('shows dash when payer is null', () => {
    const payerlessPayment = [MOCK_PAYMENTS[2]];
    const { container } = render(<MpRecentPaymentsTable payments={payerlessPayment} />);

    expect(container.textContent).toContain('—');
  });
});

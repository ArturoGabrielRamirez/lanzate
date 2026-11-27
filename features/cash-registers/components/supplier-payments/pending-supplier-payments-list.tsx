'use client';

import { useTranslations } from 'next-intl';

import type { PendingSupplierPaymentsListProps } from '@/features/cash-registers/types/cash-registers.types';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';

/**
 * Pending Supplier Payments List
 *
 * The register's `PENDING` supplier payments as rows "proveedor · nota" and
 * amount (spec §4.8, §6.1), for the POS shift panel and close step 1. The
 * caller puts the section title. "Pagar" shows when `canPay`; the "reservados"
 * line shows when the caller can tell how much cash is in the register.
 */
export function PendingSupplierPaymentsList({ payments, canPay, onPay, cashInRegister }: PendingSupplierPaymentsListProps) {
  const t = useTranslations('store.cashRegisters.supplierPayments');

  const reserved = Math.round(payments.reduce((sum, payment) => sum + payment.assignedAmount, 0) * 100) / 100;

  return (
    <div className="space-y-1">
      <ul className="space-y-1 text-sm">
        {payments.map((payment) => (
          <li key={payment.id} className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate">
              {payment.supplierName}
              {payment.note && <span className="text-muted-foreground"> · {payment.note}</span>}
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span className="tabular-nums">{formatCurrency(payment.assignedAmount)}</span>
              {canPay && (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  aria-label={t('payAria', { supplier: payment.supplierName })}
                  onClick={() => onPay(payment)}
                >
                  {t('pay')}
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {cashInRegister !== undefined && (
        <Text size="caption">
          {t('reserved', { total: formatCurrency(cashInRegister), reserved: formatCurrency(reserved) })}
        </Text>
      )}
    </div>
  );
}

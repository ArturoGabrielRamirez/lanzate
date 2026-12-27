'use client';

import { Check, Pencil, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { SUPPLIER_PAYMENT_ROW_GRID_CLASSNAME } from '@/features/cash-registers/constants/cash-registers-table.constants';
import type { SupplierPaymentsTableProps } from '@/features/cash-registers/types/cash-registers.types';
import { BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { IndustrialTableHeader, IndustrialTableRow, IndustrialTableShell } from '@/features/global/components/industrial-table';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';

/**
 * Supplier Payments Table
 *
 * The pending supplier payments of one branch's registers (spec §4.8, §6.3),
 * for supervisors: supplier and note, register, amount and the actions.
 * "Corregir" and "Cancelar" always; "Pagar" only on a register in use and for
 * whoever can record movements (the payment goes into the open shift).
 */
export function SupplierPaymentsTable({ registers, canRecordMovements, onEdit, onCancel, onPay }: SupplierPaymentsTableProps) {
  const t = useTranslations('store.cashRegisters.supplierPayments');

  const rows = registers.flatMap((register) => register.pendingSupplierPayments.map((payment) => ({ payment, register })));

  return (
    <section className="flex flex-col gap-2" aria-label={t('title')}>
      <h3 className="text-sm font-medium">{t('title')}</h3>
      <IndustrialTableShell>
        <IndustrialTableHeader
          gridClassName={SUPPLIER_PAYMENT_ROW_GRID_CLASSNAME}
          columns={[
            { key: 'supplier', label: t('table.columns.supplier') },
            { key: 'register', label: t('table.columns.register') },
            { key: 'amount', label: t('table.columns.amount') },
            { key: 'actions', label: t('table.columns.actions') },
          ]}
        />
        <div className="flex flex-col divide-y divide-border">
          {rows.map(({ payment, register }) => {
            const canPay = canRecordMovements && register.status === 'IN_USE';

            return (
              // The wrapper carries the divider: IndustrialTableRow's border-0 would cancel it
              <div key={payment.id}>
                <IndustrialTableRow gridClassName={SUPPLIER_PAYMENT_ROW_GRID_CLASSNAME}>
                  <BaseCardHeader
                    title={<span className="text-sm font-medium">{payment.supplierName}</span>}
                    description={
                      <>
                        {payment.note && <span className="block truncate text-xs text-muted-foreground">{payment.note}</span>}
                        {/* Below md the register and amount columns are hidden: keep them readable here. */}
                        <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground md:hidden">
                          <span>{register.name}</span>
                          <Text as="span" size="inherit" mono tone="inherit">{formatCurrency(payment.assignedAmount)}</Text>
                        </span>
                      </>
                    }
                  />

                  <BaseCardContent className="hidden items-center justify-center md:flex">
                    <span className="truncate text-sm">{register.name}</span>
                  </BaseCardContent>

                  <BaseCardContent className="hidden items-center justify-center md:flex">
                    <Text as="span" size="xs" mono tone="inherit">{formatCurrency(payment.assignedAmount)}</Text>
                  </BaseCardContent>

                  <BaseCardFooter align="center">
                    <div className="flex items-center gap-1">
                      {canPay && (
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          onClick={() => onPay(payment)}
                          aria-label={t('table.payAria', { supplier: payment.supplierName })}
                          tooltip={t('pay')}
                        >
                          <Check className="size-3.5" />
                        </Button>
                      )}
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        onClick={() => onEdit(payment)}
                        aria-label={t('table.editAria', { supplier: payment.supplierName })}
                        tooltip={t('table.edit')}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        className="text-destructive! hover:text-destructive!"
                        onClick={() => onCancel(payment)}
                        aria-label={t('table.cancelAria', { supplier: payment.supplierName })}
                        tooltip={t('table.cancel')}
                      >
                        <X className="size-3.5" />
                      </Button>
                    </div>
                  </BaseCardFooter>
                </IndustrialTableRow>
              </div>
            );
          })}
        </div>
      </IndustrialTableShell>
    </section>
  );
}

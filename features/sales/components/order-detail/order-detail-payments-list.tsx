'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Receipt } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { PaymentCardRow } from '@/features/sales/components/order-detail/payment-card-row';
import type { OrderDetailPaymentsListProps } from '@/features/sales/types/order-detail.types';
import { containerVariants, itemVariants } from '@/features/sales/utils/payment-display';

export function OrderDetailPaymentsList({ payments, currency }: OrderDetailPaymentsListProps) {
  const t = useTranslations('orders');
  const isMobile = useIsMobile();

  return (
    <div className="flex flex-col gap-2">
      <Title size="sm">{t('detail.paymentsSection')}</Title>

      {payments.length > 0 && (
        <BaseSurface
          grainy
          rounded="md"
          variant="muted"
          padding="sm"
          className="hidden md:grid grid-cols-[2fr_1fr_1fr_1fr] items-center"
        >
          <Typography variant="muted">{t('detail.columnMethod')}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">
            {t('detail.columnStatus')}
          </Typography>
          <Typography variant="muted" className="text-center border-l border-border">
            {t('detail.columnDate')}
          </Typography>
          <Typography variant="muted" className="text-center border-l border-border">
            {t('detail.columnAmount')}
          </Typography>
        </BaseSurface>
      )}

      {payments.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-12">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50 ring-1 ring-border shadow-sm">
            <Receipt className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">{t('detail.noPayments')}</p>
        </div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col gap-2"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {payments.map((payment) => (
              <motion.div key={payment.id} variants={itemVariants} initial="hidden" animate="visible" layout>
                <PaymentCardRow payment={payment} currency={currency} isMobile={isMobile} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}

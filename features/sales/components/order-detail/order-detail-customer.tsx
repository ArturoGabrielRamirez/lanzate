'use client';

import { Mail, MessageSquare, Phone, StickyNote, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { DetailHeroCard } from '@/features/global/components/detail-hero-card';
import { DetailsItem } from '@/features/global/components/details-card/details-item';
import { Text } from '@/features/global/components/typography/text/text';
import type { OrderDetailCustomerProps } from '@/features/sales/types/order-detail.types';

export function OrderDetailCustomer({ order }: OrderDetailCustomerProps) {
  const t = useTranslations('orders');

  const customerName = order.customerName ?? t('cardRow.unknownCustomer');
  const hasNotes = !!order.notes;
  const hasInternalNotes = !!order.internalNotes;

  // `user` is a live join (unlike the customerName/Email/Phone snapshots, which
  // are unaffected) — an anonymized account keeps the row but its username is
  // overwritten to `deleted_<cuid>` (docs/account-delete.md #41).
  const createdByLabel = order.user?.isAnonymized
    ? t('detail.deletedUser')
    : order.user?.username ?? order.user?.email ?? null;

  return (
    <DetailHeroCard
      title={t('detail.customerSection')}
      action={
        <Text size="xs" mono>
          {order.channel === 'POS' ? t('channel.POS') : t('channel.STOREFRONT')}
        </Text>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col">
          <DetailsItem
            icon={<UserRound className="size-3.5" />}
            label={t('detail.customerName')}
            value={customerName}
            hideEditButton
          />
          {order.customerEmail && (
            <DetailsItem
              icon={<Mail className="size-3.5" />}
              label={t('detail.customerEmail')}
              value={<Text as="span" size="inherit" tone="inherit" truncate className="max-w-28">{order.customerEmail}</Text>}
              hideEditButton
            />
          )}
          {order.customerPhone && (
            <DetailsItem
              icon={<Phone className="size-3.5" />}
              label={t('detail.customerPhone')}
              value={<Text as="span" size="inherit" tone="inherit" mono>{order.customerPhone}</Text>}
              hideEditButton
            />
          )}
          {createdByLabel && (
            <DetailsItem
              icon={<UserRound className="size-3.5" />}
              label={t('detail.createdBy')}
              value={createdByLabel}
              hideEditButton
            />
          )}
        </div>

        {hasNotes && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
              <Text size="xs" weight="semibold" tone="foreground">{t('detail.notes')}</Text>
            </div>
            <Text size="xs" as="p" leading="relaxed" className="pl-5">
              {order.notes}
            </Text>
          </div>
        )}

        {hasInternalNotes && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
              <StickyNote className="h-3.5 w-3.5 text-muted-foreground" />
              <Text size="xs" weight="semibold" tone="foreground">{t('detail.internalNotes')}</Text>
            </div>
            <Text size="xs" as="p" leading="relaxed" className="pl-5">
              {order.internalNotes}
            </Text>
          </div>
        )}
      </div>
    </DetailHeroCard>
  );
}

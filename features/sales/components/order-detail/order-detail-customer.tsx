'use client';

import { Mail, MessageSquare, Phone, StickyNote, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import type { OrderDetailCustomerProps } from '@/features/sales/types/order-detail.types';

export function OrderDetailCustomer({ order }: OrderDetailCustomerProps) {
  const t = useTranslations('orders');
  const isMobile = useIsMobile();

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
    <BaseCard grainy rounded="md" size={isMobile ? 'sm' : 'lg'} padding="none">
      <BaseCardHeader
        title={<Title>{t('detail.customerSection')}</Title>}
        action={
          <Text size="xs" className="text-muted-foreground font-mono">
            {order.channel === 'POS' ? t('channel.POS') : t('channel.STOREFRONT')}
          </Text>
        }
      />

      <BaseCardContent className="flex flex-col gap-4">
        <div className="@container">
          <div className="grid grid-cols-1 @md:grid-cols-2 gap-2">
            <Item
              layout="horizontal"
              hover="primary"
              size="sm"
              padding="sm"
              rounded="md"
              variant="outline"
              icon={<UserRound className="h-4 w-4" />}
              iconVariant="primary"
              label={t('detail.customerName')}
              suffix={<Text size="xs" className="font-semibold">{customerName}</Text>}
            />
            {order.customerEmail && (
              <Item
                layout="horizontal"
                hover="primary"
                size="sm"
                padding="sm"
                rounded="md"
                variant="outline"
                icon={<Mail className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.customerEmail')}
                suffix={<Text size="xs" className="font-semibold truncate max-w-28">{order.customerEmail}</Text>}
              />
            )}
            {order.customerPhone && (
              <Item
                layout="horizontal"
                hover="primary"
                size="sm"
                padding="sm"
                rounded="md"
                variant="outline"
                icon={<Phone className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.customerPhone')}
                suffix={<Text size="xs" className="font-semibold font-mono">{order.customerPhone}</Text>}
              />
            )}
            {createdByLabel && (
              <Item
                layout="horizontal"
                hover="primary"
                size="sm"
                padding="sm"
                rounded="md"
                variant="outline"
                icon={<UserRound className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.createdBy')}
                suffix={<Text size="xs" className="font-semibold">{createdByLabel}</Text>}
              />
            )}
          </div>
        </div>

        {hasNotes && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
              <Text size="xs" className="font-semibold text-foreground">{t('detail.notes')}</Text>
            </div>
            <Text size="xs" as="p" className="text-muted-foreground leading-relaxed pl-5">
              {order.notes}
            </Text>
          </div>
        )}

        {hasInternalNotes && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
              <StickyNote className="h-3.5 w-3.5 text-muted-foreground" />
              <Text size="xs" className="font-semibold text-foreground">{t('detail.internalNotes')}</Text>
            </div>
            <Text size="xs" as="p" className="text-muted-foreground leading-relaxed pl-5">
              {order.internalNotes}
            </Text>
          </div>
        )}

        {!hasNotes && !hasInternalNotes && !order.customerEmail && !order.customerPhone && !createdByLabel && (
          <Text size="xs" className="text-muted-foreground">—</Text>
        )}
      </BaseCardContent>
    </BaseCard>
  );
}

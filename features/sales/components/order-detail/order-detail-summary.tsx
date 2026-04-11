'use client';

import {
  BadgeCheck,
  Building2,
  Calendar,
  Hash,
  Mail,
  MessageSquare,
  MoreHorizontal,
  Phone,
  ReceiptText,
  ShoppingBag,
  StickyNote,
  Tag,
  UserRound,
  Wallet,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseCard, BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { cancelOrderAction } from '@/features/sales/actions/cancel-order.action';
import { AddPaymentDialog } from '@/features/sales/components/order-detail/add-payment-dialog';
import type { OrderDetailSummaryProps } from '@/features/sales/types/order-detail.types';
import { fulfillmentTypeIcon } from '@/features/sales/utils/fulfillment-display';
import { lifecycleBadgeVariant, paymentBadgeVariant } from '@/features/sales/utils/order-status-display';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/features/shadcn/components/ui/drawer';

export function OrderDetailSummary({ order, subdomain: _subdomain }: OrderDetailSummaryProps) {
  const t = useTranslations('orders');
  const isMobile = useIsMobile();
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const lifecycleVariant = lifecycleBadgeVariant(order.lifecycleStatus);
  const paymentVariant = paymentBadgeVariant(order.paymentStatus);

  const { total, subtotal, discountTotal, taxTotal, shippingTotal, paidTotal } = order;

  const placedDate = order.placedAt ? new Date(order.placedAt).toLocaleDateString('es-AR') : null;
  const createdDate = new Date(order.createdAt).toLocaleDateString('es-AR');

  const handleCancelOrder = async () => {
    if (!window.confirm(t('detail.actions.cancelConfirmation'))) return;

    setIsCancelling(true);
    try {
      const response = await cancelOrderAction({
        orderId: order.id,
        stockReturnMode: 'RESTOCK_ALL',
      });

      if (response.hasError) {
        toast.error(response.message);
      } else {
        toast.success(t('detail.actions.cancelSuccess'));
      }
    } catch (error) {
      toast.error(t('global.errors.unexpected'));
    } finally {
      setIsCancelling(false);
    }
  };

  const isTerminal = order.lifecycleStatus === 'COMPLETED' || order.lifecycleStatus === 'CANCELLED';
  const isPaid = order.paymentStatus === 'PAID';

  return (
    <BaseCard grainy rounded="md" size={isMobile ? 'sm' : 'lg'} padding="none" className="h-full">
      <BaseCardHeader
        title={
          <Title>
            {t('detail.title', { number: order.saleNumber })}
          </Title>
        }
        action={
          <div className="flex items-center gap-1.5">
            <Badge variant={lifecycleVariant} size="sm">
              {t(`lifecycleStatus.${order.lifecycleStatus}`)}
            </Badge>
            <Badge variant={paymentVariant} size="sm">
              {t(`paymentStatus.${order.paymentStatus}`)}
            </Badge>
            {order.fulfillments[0] && (
              <Badge variant="outline" size="sm">
                <span className="flex items-center gap-1">
                  {fulfillmentTypeIcon(order.fulfillments[0].type)}
                  {t(`fulfillmentType.${order.fulfillments[0].type}`)}
                </span>
              </Badge>
            )}
          </div>
        }
      />

      <BaseCardContent className="py-0 flex flex-col gap-4 grow">
        <div className="@container">
          <div className="grid grid-cols-1">
            <Item
              layout="horizontal"
              hover="primary"
              size="sm"
              padding="none"
              className="pr-1"
              rounded="md"
              variant="ghost"
              icon={<Hash className="size-4" />}
              iconVariant="primary"
              label={t('detail.saleNumber')}
              suffix={<Text size="xs" className="font-semibold font-mono">#{order.saleNumber}</Text>}
            />
            <Item
              layout="horizontal"
              hover="primary"
              size="sm"
              padding="none"
              className="pr-1"
              rounded="md"
              variant="ghost"
              icon={<ShoppingBag className="size-4" />}
              iconVariant="primary"
              label={t('detail.channel')}
              suffix={
                <Badge variant="outline" size="sm">{t(`channel.${order.channel}`)}</Badge>
              }
            />
            {order.branch && (
              <Item
                layout="horizontal"
                hover="primary"
                size="sm"
                padding="none"
                className="pr-1"
                rounded="md"
                variant="ghost"
                icon={<Building2 className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.branch')}
                suffix={<Text size="xs" className="font-semibold text-right">{order.branch.name}</Text>}
              />
            )}
            <Item
              layout="horizontal"
              hover="primary"
              size="sm"
              padding="none"
              className="pr-1"
              rounded="md"
              variant="ghost"
              icon={<Calendar className="h-4 w-4" />}
              iconVariant="primary"
              label={t('detail.date')}
              suffix={<Text size="xs" className="font-semibold font-mono">{placedDate ?? createdDate}</Text>}
            />
          </div>
        </div>

        {/* Customer info */}
        <div className="flex flex-col gap-1">
          <Item
            layout="horizontal"
            size="sm"
            padding="none"
            className="pr-1"
            rounded="md"
            variant="ghost"
            icon={<UserRound className="h-4 w-4" />}
            iconVariant="primary"
            label={t('detail.customerName')}
            suffix={
              <Text size="xs" className={order.customerName ? 'font-semibold truncate max-w-36 text-right' : 'text-muted-foreground'}>
                {order.customerName ?? t('cardRow.unknownCustomer')}
              </Text>
            }
          />
          {order.customerEmail && (
            <Item
              layout="horizontal"
              size="sm"
              padding="none"
              className="pr-1"
              rounded="md"
              variant="ghost"
              icon={<Mail className="h-4 w-4" />}
              iconVariant="primary"
              label={t('detail.customerEmail')}
              suffix={<Text size="xs" className="font-semibold truncate max-w-36 text-right">{order.customerEmail}</Text>}
            />
          )}
          {order.customerPhone && (
            <Item
              layout="horizontal"
              size="sm"
              padding="none"
              className="pr-1"
              rounded="md"
              variant="ghost"
              icon={<Phone className="h-4 w-4" />}
              iconVariant="primary"
              label={t('detail.customerPhone')}
              suffix={<Text size="xs" className="font-semibold font-mono text-right">{order.customerPhone}</Text>}
            />
          )}
          {order.notes && (
            <Item
              layout="horizontal"
              size="sm"
              padding="none"
              className="pr-1"
              rounded="md"
              variant="ghost"
              icon={<MessageSquare className="h-4 w-4" />}
              iconVariant="primary"
              label={t('detail.notes')}
              suffix={<Text size="xs" className="truncate max-w-36 text-muted-foreground text-right">{order.notes}</Text>}
            />
          )}
          {order.internalNotes && (
            <Item
              layout="horizontal"
              size="sm"
              padding="none"
              className="pr-1"
              rounded="md"
              variant="ghost"
              icon={<StickyNote className="h-4 w-4" />}
              iconVariant="primary"
              label={t('detail.internalNotes')}
              suffix={<Text size="xs" className="truncate max-w-36 text-muted-foreground text-right">{order.internalNotes}</Text>}
            />
          )}
          {order.user && (
            <Item
              layout="horizontal"
              size="sm"
              padding="none"
              className="pr-1"
              rounded="md"
              variant="ghost"
              icon={<UserRound className="h-4 w-4" />}
              iconVariant="muted"
              label={t('detail.createdBy')}
              suffix={<Text size="xs" className="text-muted-foreground truncate max-w-36 text-right">{order.user.username ?? order.user.email}</Text>}
            />
          )}
        </div>

        {/* Financial breakdown */}
        <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed">
          <Text size="xs" className="font-semibold text-foreground">{t('detail.financials')}</Text>
          <div className="flex flex-col gap-1">
            <Item
              layout="horizontal"
              size="sm"
              padding="none"
              className="pr-1"
              rounded="md"
              variant="ghost"
              icon={<ReceiptText className="h-4 w-4" />}
              iconVariant="primary"
              label={t('detail.subtotal')}
              suffix={<Text size="xs" className="font-mono">{formatCurrency(subtotal, 'es-AR', order.currency)}</Text>}
            />
            {discountTotal > 0 && (
              <Item
                layout="horizontal"
                size="sm"
                padding="none"
                className="pr-1"
                rounded="md"
                variant="ghost"
                icon={<Tag className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.discount')}
                suffix={<Text size="xs" className="font-mono text-destructive">- {formatCurrency(discountTotal, 'es-AR', order.currency)}</Text>}
              />
            )}
            {taxTotal > 0 && (
              <Item
                layout="horizontal"
                size="sm"
                padding="none"
                className="pr-1"
                rounded="md"
                variant="ghost"
                icon={<BadgeCheck className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.tax')}
                suffix={<Text size="xs" className="font-mono">{formatCurrency(taxTotal, 'es-AR', order.currency)}</Text>}
              />
            )}
            {shippingTotal > 0 && (
              <Item
                layout="horizontal"
                size="sm"
                padding="none"
                className="pr-1"
                rounded="md"
                variant="ghost"
                icon={<ShoppingBag className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.shipping')}
                suffix={<Text size="xs" className="font-mono">{formatCurrency(shippingTotal, 'es-AR', order.currency)}</Text>}
              />
            )}
            <Item
              layout="horizontal"
              size="sm"
              padding="none"
              className="pr-1"
              rounded="md"
              variant="ghost"
              icon={<Wallet className="h-4 w-4" />}
              iconVariant="primary"
              label={t('detail.total')}
              suffix={
                <Text size="sm" className="font-bold font-mono text-primary">
                  {formatCurrency(total, 'es-AR', order.currency)}
                </Text>
              }
            />
            {paidTotal > 0 && paidTotal < total && (
              <Item
                layout="horizontal"
                size="sm"
                padding="none"
                className="pr-1"
                rounded="md"
                variant="ghost"
                icon={<Wallet className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.paid')}
                suffix={<Text size="xs" className="font-mono text-emerald-600">{formatCurrency(paidTotal, 'es-AR', order.currency)}</Text>}
              />
            )}
          </div>
        </div>
      </BaseCardContent>

      <BaseCardFooter align="end">
        {/* Desktop: inline buttons */}
        {!isTerminal && (
          <div className="hidden md:flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCancelOrder}
              disabled={isCancelling}
            >
              {t('detail.actions.cancel')}
            </Button>
            {!isPaid && (
              <Button
                variant="default"
                size="sm"
                onClick={() => setPaymentOpen(true)}
              >
                {t('detail.actions.addPayment')}
              </Button>
            )}
          </div>
        )}

        {/* Mobile: three-dot → drawer */}
        {!isTerminal && (
          <div className="md:hidden">
            <Drawer>
              <DrawerTrigger asChild>
                <Button variant="outline" size="icon">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DrawerTrigger>
              <DrawerContent>
                <DrawerHeader>
                  <DrawerTitle>{t('detail.title', { number: order.saleNumber })}</DrawerTitle>
                </DrawerHeader>
                <div className="flex flex-col gap-2 p-4 pb-8">
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={handleCancelOrder}
                    disabled={isCancelling}
                  >
                    {t('detail.actions.cancel')}
                  </Button>
                  {!isPaid && (
                    <Button
                      variant="default"
                      className="w-full justify-start"
                      onClick={() => setPaymentOpen(true)}
                    >
                      {t('detail.actions.addPayment')}
                    </Button>
                  )}
                </div>
              </DrawerContent>
            </Drawer>
          </div>
        )}
      </BaseCardFooter>

      <AddPaymentDialog
        orderId={order.id}
        total={order.total}
        paidTotal={order.paidTotal}
        currency={order.currency}
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
      />
    </BaseCard>
  );
}


'use client';

import { Building2, Calendar, Hash, MapPin, ShieldCheck, Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseCard, BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { DigitalDownloadsPanel } from '@/features/sales/components/order-detail/digital-downloads-panel';
import type { FulfillmentCardProps } from '@/features/sales/types/order-detail.types';
import { fulfillmentStatusVariant, fulfillmentTypeIcon } from '@/features/sales/utils/fulfillment-display';
import { Link } from '@/i18n/navigation';

export function FulfillmentCard({ fulfillment, subdomain, hideHeader, customerEmail = null, actions }: FulfillmentCardProps) {
  const t = useTranslations('orders');

  const scheduledDate = fulfillment.scheduledFor
    ? new Date(fulfillment.scheduledFor).toLocaleDateString('es-AR')
    : null;

  const deliveryAddress = fulfillment.address as {
    street?: string;
    city?: string;
    state?: string;
  } | null;

  return (
    <BaseCard
      variant="ghost"
      padding="none"
      rounded="md"
      grainy
      className="border-none!"
    >
      {!hideHeader && (
        <BaseCardHeader
          icon={fulfillmentTypeIcon(fulfillment.type)}
          title={t(`fulfillmentType.${fulfillment.type}`)}
          description={scheduledDate}
          // With several fulfillments each one shows its own status: the outer
          // card's badge could only speak for one of them
          action={
            <Badge variant={fulfillmentStatusVariant(fulfillment.status)} size="sm">
              {t(`fulfillmentStatus.${fulfillment.status}`)}
            </Badge>
          }
        />
      )}

      <BaseCardContent className="px-2 pb-2 flex flex-col gap-2">
        <div className="@container">
          <div className="grid grid-cols-1 @md:grid-cols-2 gap-2">
            {fulfillment.branch && (
              <Item
                layout="horizontal"
                size="sm"
                padding="sm"
                rounded="md"
                variant="ghost"
                className="border-0 col-span-full"
                icon={<Building2 className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.branch')}
                suffix={
                  <Link
                    href={`/stores/${subdomain}/operations/branches/${fulfillment.branch.id}`}
                    className="hover:underline"
                  >
                    <Text size="xs" className="font-semibold text-right">
                      {fulfillment.branch.name}
                    </Text>
                  </Link>
                }
              />
            )}

            {scheduledDate && (
              <Item
                layout="horizontal"
                size="sm"
                padding="none"
                rounded="md"
                variant="ghost"
                className="border-0"
                icon={<Calendar className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.scheduledFor')}
                suffix={<Text size="xs" className="font-semibold font-mono">{scheduledDate}</Text>}
              />
            )}

            {fulfillment.type === 'DELIVERY' && fulfillment.trackingNumber && (
              <>
                {fulfillment.carrier && (
                  <Item
                    layout="horizontal"
                    size="sm"
                    padding="none"
                    rounded="md"
                    variant="ghost"
                    className="border-0"
                    icon={<Truck className="h-4 w-4" />}
                    iconVariant="primary"
                    label={t('detail.carrier')}
                    suffix={<Text size="xs" className="font-semibold">{fulfillment.carrier}</Text>}
                  />
                )}
                <Item
                  layout="horizontal"
                  size="sm"
                  padding="none"
                  rounded="md"
                  variant="ghost"
                  className="border-0"
                  icon={<Hash className="h-4 w-4" />}
                  iconVariant="primary"
                  label={t('detail.trackingNumber')}
                  suffix={<Text size="xs" className="font-semibold font-mono">{fulfillment.trackingNumber}</Text>}
                />
              </>
            )}


            {fulfillment.type === 'DIGITAL' && fulfillment.digitalStatus != null && (
              <Item
                layout="horizontal"
                size="sm"
                padding="none"
                rounded="md"
                variant="ghost"
                className="border-0"
                icon={<ShieldCheck className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.digitalStatus')}
                suffix={
                  <Text size="xs" className="font-semibold">
                    {t(`fulfillmentDigitalStatus.${fulfillment.digitalStatus}`)}
                  </Text>
                }
              />
            )}
          </div>
        </div>

        {/* Each product's downloads and "Reenviar link" (fase 6 of sales-digital-delivery-plan.md) */}
        {fulfillment.type === 'DIGITAL' && (
          <DigitalDownloadsPanel orderId={fulfillment.orderId} fulfillment={fulfillment} customerEmail={customerEmail} />
        )}

        {fulfillment.type === 'DELIVERY' && deliveryAddress && (
          <Item
            layout="horizontal"
            size="sm"
            padding="none"
            rounded="md"
            variant="ghost"
            className="border-0"
            icon={<MapPin className="h-4 w-4" />}
            iconVariant="primary"
            label={t('detail.address')}
            suffix={
              <Text size="xs" className="font-semibold text-right">
                {[deliveryAddress.street, deliveryAddress.city, deliveryAddress.state]
                  .filter(Boolean)
                  .join(', ')}
              </Text>
            }
          />
        )}

        {(fulfillment.type === 'DELIVERY'
          ? fulfillment.deliveryNotes
          : fulfillment.type === 'PICKUP'
            ? fulfillment.pickupNotes
            : null) && (
            <Text size="xs" as="p" className="text-muted-foreground leading-relaxed px-1">
              {fulfillment.type === 'DELIVERY' ? fulfillment.deliveryNotes : fulfillment.pickupNotes}
            </Text>
          )}

      </BaseCardContent>

      {actions && <BaseCardFooter align="end" className="px-2 pb-2">{actions}</BaseCardFooter>}
    </BaseCard>
  );
}

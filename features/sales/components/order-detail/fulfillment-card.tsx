'use client';

import { Building2, Calendar, Hash, MapPin, ShieldCheck, Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { DetailsItem } from '@/features/global/components/details-card/details-item';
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

  const notes =
    fulfillment.type === 'DELIVERY'
      ? fulfillment.deliveryNotes
      : fulfillment.type === 'PICKUP'
        ? fulfillment.pickupNotes
        : null;

  return (
    <div data-slot="fulfillment-card" className="flex flex-col gap-2">
      {!hideHeader && (
        // With several fulfillments each one shows its own status: the outer card's badge could only
        // speak for one of them
        <Item
          layout="horizontal"
          size="sm"
          padding="none"
          rounded="control"
          iconRounded="control"
          variant="ghost"
          icon={fulfillmentTypeIcon(fulfillment.type)}
          iconVariant="primary"
          label={t(`fulfillmentType.${fulfillment.type}`)}
          description={scheduledDate}
          suffix={
            <Badge variant={fulfillmentStatusVariant(fulfillment.status)} size="sm">
              {t(`fulfillmentStatus.${fulfillment.status}`)}
            </Badge>
          }
        />
      )}

      <div className="flex flex-col">
        {fulfillment.branch && (
          <DetailsItem
            icon={<Building2 className="size-3.5" />}
            label={t('detail.branch')}
            value={
              <Link
                href={`/stores/${subdomain}/operations/branches/${fulfillment.branch.id}`}
                className="hover:underline"
              >
                {fulfillment.branch.name}
              </Link>
            }
            hideEditButton
          />
        )}

        {scheduledDate && (
          <DetailsItem
            icon={<Calendar className="size-3.5" />}
            label={t('detail.scheduledFor')}
            value={<Text as="span" size="inherit" tone="inherit" mono>{scheduledDate}</Text>}
            hideEditButton
          />
        )}

        {fulfillment.type === 'DELIVERY' && fulfillment.trackingNumber && (
          <>
            {fulfillment.carrier && (
              <DetailsItem
                icon={<Truck className="size-3.5" />}
                label={t('detail.carrier')}
                value={fulfillment.carrier}
                hideEditButton
              />
            )}
            <DetailsItem
              icon={<Hash className="size-3.5" />}
              label={t('detail.trackingNumber')}
              value={<Text as="span" size="inherit" tone="inherit" mono>{fulfillment.trackingNumber}</Text>}
              hideEditButton
            />
          </>
        )}

        {fulfillment.type === 'DIGITAL' && fulfillment.digitalStatus != null && (
          <DetailsItem
            icon={<ShieldCheck className="size-3.5" />}
            label={t('detail.digitalStatus')}
            value={t(`fulfillmentDigitalStatus.${fulfillment.digitalStatus}`)}
            hideEditButton
          />
        )}

        {fulfillment.type === 'DELIVERY' && deliveryAddress && (
          <DetailsItem
            icon={<MapPin className="size-3.5" />}
            label={t('detail.address')}
            value={[deliveryAddress.street, deliveryAddress.city, deliveryAddress.state].filter(Boolean).join(', ')}
            hideEditButton
          />
        )}
      </div>

      {/* Each product's downloads and "Reenviar link" (fase 6 of sales-digital-delivery-plan.md) */}
      {fulfillment.type === 'DIGITAL' && (
        <DigitalDownloadsPanel orderId={fulfillment.orderId} fulfillment={fulfillment} customerEmail={customerEmail} />
      )}

      {notes && (
        <Text size="xs" as="p" leading="relaxed">
          {notes}
        </Text>
      )}

      {actions && <div className="flex justify-end">{actions}</div>}
    </div>
  );
}

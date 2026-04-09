'use client';

import { Building2, Calendar, Download, MapPin, Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import type { FulfillmentCardProps } from '@/features/sales/types/order-detail.types';
import {
  fulfillmentStatusVariant,
  fulfillmentTypeIcon,
} from '@/features/sales/utils/fulfillment-display';
import { Link } from '@/i18n/navigation';


export function FulfillmentCard({ fulfillment, subdomain }: FulfillmentCardProps) {
  const t = useTranslations('orders');
  const statusVariant = fulfillmentStatusVariant(fulfillment.status);

  const scheduledDate = fulfillment.scheduledFor
    ? new Date(fulfillment.scheduledFor).toLocaleDateString('es-AR')
    : null;

  const deliveryAddress = fulfillment.address as {
    street?: string;
    city?: string;
    state?: string;
  } | null;

  return (
    <BaseCard grainy rounded="md" size="sm" padding="none">
      <BaseCardHeader
        title={
          <div className="flex items-center gap-2">
            {fulfillmentTypeIcon(fulfillment.type)}
            <span>{t(`fulfillmentType.${fulfillment.type}`)}</span>
          </div>
        }
        action={
          <Badge variant={statusVariant} size="sm">
            {t(`fulfillmentStatus.${fulfillment.status}`)}
          </Badge>
        }
      />

      <BaseCardContent className="py-0 flex flex-col gap-2">
        <div className="@container">
          <div className="grid grid-cols-1 @md:grid-cols-2 gap-2">
            {fulfillment.branch && (
              <Item
                layout="horizontal"
                size="sm"
                padding="sm"
                rounded="md"
                variant="outline"
                icon={<Building2 className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.branch')}
                suffix={
                  <Link
                    href={`/stores/${subdomain}/operations/branches/${fulfillment.branch.id}`}
                    className="text-xs font-semibold hover:underline"
                  >
                    {fulfillment.branch.name}
                  </Link>
                }
              />
            )}

            {scheduledDate && (
              <Item
                layout="horizontal"
                size="sm"
                padding="sm"
                rounded="md"
                variant="outline"
                icon={<Calendar className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.scheduledFor')}
                suffix={<Text size="xs" className="font-semibold font-mono">{scheduledDate}</Text>}
              />
            )}

            {fulfillment.type === 'DELIVERY' && fulfillment.trackingNumber && (
              <Item
                layout="horizontal"
                size="sm"
                padding="sm"
                rounded="md"
                variant="outline"
                icon={<Truck className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.trackingNumber')}
                suffix={<Text size="xs" className="font-semibold font-mono">{fulfillment.trackingNumber}</Text>}
              />
            )}

            {fulfillment.type === 'DIGITAL' && fulfillment.downloadCount !== null && (
              <Item
                layout="horizontal"
                size="sm"
                padding="sm"
                rounded="md"
                variant="outline"
                icon={<Download className="h-4 w-4" />}
                iconVariant="primary"
                label={t('detail.downloads')}
                suffix={
                  <Text size="xs" className="font-semibold font-mono">
                    {fulfillment.downloadCount}
                    {fulfillment.downloadLimit ? ` / ${fulfillment.downloadLimit}` : ''}
                  </Text>
                }
              />
            )}
          </div>
        </div>

        {fulfillment.type === 'DELIVERY' && deliveryAddress && (
          <Item
            layout="horizontal"
            size="sm"
            padding="sm"
            rounded="md"
            variant="outline"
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
    </BaseCard>
  );
}

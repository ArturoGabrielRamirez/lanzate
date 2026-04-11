'use client';

import { Building2, Calendar, Download, Hash, MapPin, Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { FulfillmentActionButtons } from '@/features/sales/components/order-detail/fulfillment-action-buttons';
import type { FulfillmentCardProps } from '@/features/sales/types/order-detail.types';
import { fulfillmentTypeIcon } from '@/features/sales/utils/fulfillment-display';
import { Link } from '@/i18n/navigation';




export function FulfillmentCard({ fulfillment, subdomain, hideHeader }: FulfillmentCardProps) {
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
        />
      )}

      <BaseCardContent className="px-2 pb-2 flex flex-col gap-2">
        <div className="@container">
          <div className="grid grid-cols-1 @md:grid-cols-2 gap-2">
            {fulfillment.branch && (
              <Item
                layout="horizontal"
                size="sm"
                padding="none"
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
                  icon={<Hash className="h-4 w-4" />} // Hash because it's a number/tracking
                  iconVariant="primary"
                  label={t('detail.trackingNumber')}
                  suffix={<Text size="xs" className="font-semibold font-mono">{fulfillment.trackingNumber}</Text>}
                />
              </>
            )}

            {fulfillment.type === 'DIGITAL' && fulfillment.downloadCount !== null && (
              <Item
                layout="horizontal"
                size="sm"
                padding="none"
                rounded="md"
                variant="ghost"
                className="border-0"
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

        {/* Action Buttons */}
        <div className="pt-2 mt-auto border-t border-dashed">
          <FulfillmentActionButtons 
            orderId={fulfillment.orderId}
            fulfillment={{
              id: fulfillment.id,
              type: fulfillment.type,
              status: fulfillment.status,
              deliveryStatus: fulfillment.deliveryStatus,
              pickupStatus: fulfillment.pickupStatus,
            }}
          />
        </div>
      </BaseCardContent>

    </BaseCard>
  );
}

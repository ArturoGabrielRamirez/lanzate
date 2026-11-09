'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Package } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { FulfillmentActionButtons } from '@/features/sales/components/order-detail/fulfillment-action-buttons';
import { FulfillmentCard } from '@/features/sales/components/order-detail/fulfillment-card';
import { OrderDetailEmptyState } from '@/features/sales/components/order-detail/order-detail-empty-state';
import type { OrderDetailFulfillmentProps } from '@/features/sales/types/order-detail.types';
import { fulfillmentStatusVariant, fulfillmentTypeIcon } from '@/features/sales/utils/fulfillment-display';
import { containerVariants, itemVariants } from '@/features/sales/utils/order-detail-list-animations';

type FulfillmentItem = OrderDetailFulfillmentProps['fulfillments'][number];

// DIGITAL's COMPLETED is "available", not "nothing left to do" — "Revocar
// acceso" acts on exactly that state (M29 resto, opción b). canUndoHandover
// alone isn't enough to keep the buttons visible here: DIGITAL never
// qualifies for "deshacer entrega" (getHandoverUndoBlockerData excludes it).
function isDigitalRevocable(fulfillment: FulfillmentItem) {
  return (
    fulfillment.type === 'DIGITAL' &&
    (fulfillment.digitalStatus === 'AVAILABLE' || fulfillment.digitalStatus === 'DELIVERED')
  );
}

function renderActionButtons(
  fulfillment: FulfillmentItem,
  undoableFulfillmentIds: string[],
  listenDispatchShortcut: boolean,
) {
  const canUndoHandover = undoableFulfillmentIds.includes(fulfillment.id);
  if (fulfillment.status === 'COMPLETED' && !canUndoHandover && !isDigitalRevocable(fulfillment)) {
    return null;
  }
  return (
    <FulfillmentActionButtons
      orderId={fulfillment.orderId}
      fulfillment={{
        id: fulfillment.id,
        type: fulfillment.type,
        status: fulfillment.status,
        deliveryStatus: fulfillment.deliveryStatus,
        pickupStatus: fulfillment.pickupStatus,
        digitalStatus: fulfillment.digitalStatus,
        completedAt: fulfillment.completedAt,
      }}
      canUndoHandover={canUndoHandover}
      listenDispatchShortcut={listenDispatchShortcut}
    />
  );
}

export function OrderDetailFulfillment({ fulfillments, subdomain, customerEmail = null, undoableFulfillmentIds }: OrderDetailFulfillmentProps) {
  const t = useTranslations('orders');

  const mainFulfillment = fulfillments[0];
  // More than one fulfillment (mixed physical + digital, or several physical
  // groups): each card carries its own status and buttons — the outer
  // header/footer could only speak for one of them, and in a mixed order the
  // digital one comes second (created after the physical), so it never got
  // "Revocar acceso" (sales-digital-delivery-plan.md, pendientes).
  const isMulti = fulfillments.length > 1;
  const statusVariant = mainFulfillment && !isMulti ? fulfillmentStatusVariant(mainFulfillment.status) : null;

  const isFulfillmentActive = fulfillments.some(
    (f) => f.status !== 'COMPLETED' && f.status !== 'CANCELLED',
  );

  // The "E" shortcut opens one dispatch dialog: the first delivery still to dispatch
  const dispatchShortcutId = fulfillments.find((f) => f.type === 'DELIVERY' && f.status === 'PENDING')?.id;

  // A single fulfillment keeps its buttons in the card's footer, as before
  const footerActions =
    !isMulti && mainFulfillment ? renderActionButtons(mainFulfillment, undoableFulfillmentIds, true) : null;

  // If all fulfillments share the same type, we use that type for the card title
  const firstType = mainFulfillment?.type;
  const isUniformType = fulfillments.every((f) => f.type === firstType);

  const sectionTitle =
    mainFulfillment && isUniformType
      ? t(`fulfillmentType.${mainFulfillment.type}`)
      : t('detail.fulfillmentSection');

  const sectionIcon =
    mainFulfillment && isUniformType ? (
      fulfillmentTypeIcon(mainFulfillment.type)
    ) : (
      <Package className="size-4" />
    );

  const sectionDescription =
    fulfillments.length === 1 && mainFulfillment.scheduledFor
      ? new Date(mainFulfillment.scheduledFor).toLocaleDateString('es-AR')
      : null;

  return (
    <BaseCard
      rounded="md"
      size="sm"
      padding="none"
      grainy
      divided
      className={isFulfillmentActive ? 'group bg-linear-to-br from-blue-200/60 via-blue-100/30 to-transparent dark:from-blue-950/40 dark:via-blue-950/10' : 'group'}
    >
      <BaseCardHeader
        icon={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            {sectionIcon}
          </span>
        }
        title={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            {sectionTitle}
          </span>
        }
        description={sectionDescription}
        action={
          mainFulfillment && statusVariant && (
            <Badge variant={statusVariant} size="sm">
              {t(`fulfillmentStatus.${mainFulfillment.status}`)}
            </Badge>
          )
        }
      />
      <BaseCardContent className="flex flex-col gap-2">
        {fulfillments.length === 0 ? (
          <OrderDetailEmptyState
            icon={<Package className="h-6 w-6 text-muted-foreground" />}
            text={t('detail.noFulfillment')}
          />
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="flex flex-col gap-2"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {fulfillments.map((fulfillment) => (
                <motion.div key={fulfillment.id} variants={itemVariants} initial="hidden" animate="visible" layout>
                  <FulfillmentCard
                    fulfillment={fulfillment}
                    subdomain={subdomain}
                    customerEmail={customerEmail}
                    hideHeader={!isMulti}
                    actions={
                      isMulti
                        ? renderActionButtons(fulfillment, undoableFulfillmentIds, fulfillment.id === dispatchShortcutId)
                        : undefined
                    }
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </BaseCardContent>
      {footerActions && <BaseCardFooter align="end">{footerActions}</BaseCardFooter>}
    </BaseCard>
  );
}

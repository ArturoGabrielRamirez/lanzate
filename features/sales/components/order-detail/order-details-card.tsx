import { getTranslations } from "next-intl/server";

import { Badge } from "@/features/global/components/badge/badge";
import { DetailsCard } from "@/features/global/components/details-card/details-card";
import { DetailsCardBadges } from "@/features/global/components/details-card/details-card-badges";
import { DetailsItem } from "@/features/global/components/details-card/details-item";
import { DetailsSection } from "@/features/global/components/details-card/details-section";
import { Text } from "@/features/global/components/typography/text/text";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { OrderFulfillmentWidget } from "@/features/sales/components/order-detail/order-fulfillment-widget";
import type { OrderDetailsCardProps } from "@/features/sales/types/order-detail.types";
import { toIso } from "@/features/sales/utils";
import { buildOrderItemRows } from "@/features/sales/utils/build-order-item-rows";
import { buildOrderStepTiles } from "@/features/sales/utils/build-order-step-tiles";
import { buildOrderTimelineItems } from "@/features/sales/utils/build-order-timeline-items";
import { lifecycleBadgeVariant, paymentBadgeVariant } from "@/features/sales/utils/order-status-display";

export async function OrderDetailsCard({ order }: OrderDetailsCardProps) {
  const t = await getTranslations("orders");

  const itemRows = buildOrderItemRows(order.items, order.currency);

  const {
    subtotal,
    discountTotal,
    taxTotal,
    shippingTotal,
    surchargeTotal,
    total,
    paidTotal,
    currency,
  } = order;

  return (
    <DetailsCard
      className="h-full"
      title={t("detail.detailsCardTitle")}
      // Where the order goes, as a widget under everything
      footer={
        <OrderFulfillmentWidget
          fulfillments={order.fulfillments}
          channel={order.channel}
          // The fulfillment's branch: a POS sale may be picked up at another branch (M3)
          branchName={order.fulfillments[0]?.branch?.name ?? order.branch?.name ?? null}
        />
      }
      // The progress of the order (created, payment, fulfillment, complete) as tiles, in place of its
      // activity timeline, which is hidden for now (OrderStatusTimeline stays in place)
      tiles={buildOrderStepTiles(
        buildOrderTimelineItems({
          events: order.events,
          lifecycleStatus: order.lifecycleStatus,
          paymentStatus: order.paymentStatus,
          createdAt: order.createdAt instanceof Date ? order.createdAt.toISOString() : String(order.createdAt),
          completedAt: toIso(order.completedAt),
          fulfillments: order.fulfillments.map((f) => ({ type: f.type, status: f.status, completedAt: toIso(f.completedAt) })),
        }),
        (key) => t(key as Parameters<typeof t>[0]),
      )}
      badge={
        <DetailsCardBadges>
          <Badge variant={lifecycleBadgeVariant(order.lifecycleStatus)} size="sm">
            {t(`lifecycleStatus.${order.lifecycleStatus}` as Parameters<typeof t>[0])}
          </Badge>
          <Badge variant={paymentBadgeVariant(order.paymentStatus)} size="sm">
            {t(`paymentStatus.${order.paymentStatus}` as Parameters<typeof t>[0])}
          </Badge>
        </DetailsCardBadges>
      }
    >
      {/* Productos comprados, uno debajo del otro */}
      <DetailsSection title={t("detail.itemsSection")} first>
        {itemRows.length > 0 ? (
          itemRows.map((row) => (
            <DetailsItem
              key={row.key}
              label={
                <>
                  {row.name}
                  {row.variant && (
                    <Text as="span" size="inherit" tone="foreground">
                      {" · "}
                      {row.variant}
                    </Text>
                  )}
                </>
              }
              value={row.value}
              hideEditButton
            />
          ))
        ) : (
          <DetailsItem muted label={t("detail.itemsSection")} value={t("detail.noItems")} hideEditButton />
        )}
      </DetailsSection>

      {/* Cliente */}
      <DetailsSection title={t("detail.customerSection")}>
        <DetailsItem
          muted={!(order.customerName)}
          label={t("detail.customerName")}
          value={order.customerName ?? t("cardRow.unknownCustomer")}
          hideEditButton
        />
        <DetailsItem
          muted={!order.customerEmail}
          label={t("detail.customerEmail")}
          value={order.customerEmail ?? t("detail.noCustomerEmail")}
          hideEditButton
        />
        <DetailsItem
          muted={!order.customerPhone}
          label={t("detail.customerPhone")}
          value={order.customerPhone ?? t("detail.noCustomerPhone")}
          hideEditButton
        />
      </DetailsSection>

      {/* Resumen financiero */}
      <DetailsSection title={t("detail.financials")}>
        <DetailsItem
          label={t("detail.subtotal")}
          value={formatCurrency(subtotal, "es-AR", currency)}
          hideEditButton
        />
        {discountTotal > 0 && (
          <DetailsItem
            label={t("detail.discount")}
            value={`- ${formatCurrency(discountTotal, "es-AR", currency)}`}
            hideEditButton
          />
        )}
        {taxTotal > 0 && (
          <DetailsItem
            label={t("detail.tax")}
            value={formatCurrency(taxTotal, "es-AR", currency)}
            hideEditButton
          />
        )}
        {shippingTotal > 0 && (
          <DetailsItem
            label={t("detail.shipping")}
            value={formatCurrency(shippingTotal, "es-AR", currency)}
            hideEditButton
          />
        )}
        {/* Payment-method surcharge (point 14) */}
        {surchargeTotal > 0 && (
          <DetailsItem
            label={t("detail.surcharge")}
            value={formatCurrency(surchargeTotal, "es-AR", currency)}
            hideEditButton
          />
        )}
        {paidTotal > 0 && paidTotal < total && (
          <DetailsItem label={t("detail.paid")} value={formatCurrency(paidTotal, "es-AR", currency)} hideEditButton />
        )}
      </DetailsSection>
    </DetailsCard>
  );
}

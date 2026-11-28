import { getTranslations } from "next-intl/server";

import { Badge } from "@/features/global/components/badge/badge";
import { DetailsCard } from "@/features/global/components/details-card/details-card";
import { DetailsCardBadges } from "@/features/global/components/details-card/details-card-badges";
import { DetailsItem } from "@/features/global/components/details-card/details-item";
import { DetailsSection } from "@/features/global/components/details-card/details-section";
import { formatCurrency } from "@/features/global/utils/format-currency";
import type { OrderDetailsCardProps } from "@/features/sales/types/order-detail.types";
import { toIso } from "@/features/sales/utils";
import { buildOrderStepTiles } from "@/features/sales/utils/build-order-step-tiles";
import { buildOrderTimelineItems } from "@/features/sales/utils/build-order-timeline-items";
import { lifecycleBadgeVariant, paymentBadgeVariant } from "@/features/sales/utils/order-status-display";

export async function OrderDetailsCard({ order }: OrderDetailsCardProps) {
  const t = await getTranslations("orders");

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

  const placedDate = order.placedAt
    ? new Date(order.placedAt).toLocaleDateString("es-AR")
    : new Date(order.createdAt).toLocaleDateString("es-AR");

  const uniqueProductCount = order.items.length;
  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);

  const fulfillmentType = order.fulfillments[0]?.type ?? null;
  const fulfillmentStatus = order.fulfillments[0]?.status ?? null;

  return (
    <DetailsCard
      className="h-full"
      title={t("detail.detailsCardTitle")}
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
      entityTitle={`${t("detail.saleNumber")}${order.saleNumber}`}
      entitySubtitle={order.customerName ?? t("cardRow.unknownCustomer")}
      metaLabel={t("detail.total")}
      metaValue={formatCurrency(total, "es-AR", currency)}
    >
      {/* Datos de la orden */}
      <DetailsSection title={t("detail.orderInfo")} first>
        <DetailsItem
          label={t("detail.channel")}
          value={
            <Badge variant="outline" size="sm">
              {t(`channel.${order.channel}` as Parameters<typeof t>[0])}
            </Badge>
          }
          hideEditButton
        />
        <DetailsItem
          label={t("detail.date")}
          value={placedDate}
          hideEditButton
        />
        {order.branch && (
          <DetailsItem
            label={t("detail.branch")}
            value={order.branch.name}
            hideEditButton
          />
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
        {order.customerEmail && (
          <DetailsItem
            label={t("detail.customerEmail")}
            value={order.customerEmail}
            hideEditButton
          />
        )}
        {order.customerPhone && (
          <DetailsItem
            label={t("detail.customerPhone")}
            value={order.customerPhone}
            hideEditButton
          />
        )}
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

      {/* Fulfillment */}
      <DetailsSection title={t("detail.fulfillmentSection")}>
        <DetailsItem
          muted={fulfillmentStatus === "PENDING" || !fulfillmentStatus}
          label={fulfillmentType ? t(`fulfillmentType.${fulfillmentType}` as Parameters<typeof t>[0]) : t("detail.fulfillmentSection")}
          value={fulfillmentStatus ? t(`fulfillmentStatus.${fulfillmentStatus}` as Parameters<typeof t>[0]) : "—"}
          hideEditButton
        />
        <DetailsItem label={t("detail.itemsSection")} value={`${uniqueProductCount} · ${totalUnits} u.`} hideEditButton />
      </DetailsSection>
    </DetailsCard>
  );
}

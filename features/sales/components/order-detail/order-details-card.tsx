import {
  BadgeCheck,
  Building2,
  Calendar,
  Mail,
  Package,
  Percent,
  Phone,
  Receipt,
  ReceiptText,
  ShoppingBag,
  Tag,
  UserRound,
} from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Badge } from "@/features/global/components/badge/badge";
import { DetailsCard } from "@/features/global/components/details-card/details-card";
import { DetailsCardBadges } from "@/features/global/components/details-card/details-card-badges";
import { DetailsItem } from "@/features/global/components/details-card/details-item";
import { DetailsSection } from "@/features/global/components/details-card/details-section";
import { formatCurrency } from "@/features/global/utils/format-currency";
import type { OrderDetailsCardProps } from "@/features/sales/types/order-detail.types";
import { fulfillmentTypeIcon } from "@/features/sales/utils/fulfillment-display";
import { lifecycleBadgeVariant, paymentBadgeVariant } from "@/features/sales/utils/order-status-display";

export async function OrderDetailsCard({ order, subheaderSlot }: OrderDetailsCardProps) {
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
      icon={<Receipt className="size-4" />}
      title={t("detail.detailsCardTitle")}
      subheaderSlot={subheaderSlot}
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
          icon={<ShoppingBag className="size-3.5" />}
          iconVariant="primary"
          label={t("detail.channel")}
          value={
            <Badge variant="outline" size="sm">
              {t(`channel.${order.channel}` as Parameters<typeof t>[0])}
            </Badge>
          }
          hideEditButton
        />
        <DetailsItem
          icon={<Calendar className="size-3.5" />}
          iconVariant="primary"
          label={t("detail.date")}
          value={placedDate}
          hideEditButton
        />
        {order.branch && (
          <DetailsItem
            icon={<Building2 className="size-3.5" />}
            iconVariant="primary"
            label={t("detail.branch")}
            value={order.branch.name}
            hideEditButton
          />
        )}
      </DetailsSection>

      {/* Cliente */}
      <DetailsSection title={t("detail.customerSection")}>
        <DetailsItem
          icon={<UserRound className="size-3.5" />}
          iconVariant={order.customerName ? "primary" : "muted"}
          label={t("detail.customerName")}
          value={order.customerName ?? t("cardRow.unknownCustomer")}
          hideEditButton
        />
        {order.customerEmail && (
          <DetailsItem
            icon={<Mail className="size-3.5" />}
            iconVariant="primary"
            label={t("detail.customerEmail")}
            value={order.customerEmail}
            hideEditButton
          />
        )}
        {order.customerPhone && (
          <DetailsItem
            icon={<Phone className="size-3.5" />}
            iconVariant="primary"
            label={t("detail.customerPhone")}
            value={order.customerPhone}
            hideEditButton
          />
        )}
      </DetailsSection>

      {/* Resumen financiero */}
      <DetailsSection title={t("detail.financials")}>
        <DetailsItem
          icon={<ReceiptText className="size-3.5" />}
          iconVariant="primary"
          label={t("detail.subtotal")}
          value={formatCurrency(subtotal, "es-AR", currency)}
          hideEditButton
        />
        {discountTotal > 0 && (
          <DetailsItem
            icon={<Tag className="size-3.5" />}
            iconVariant="muted"
            label={t("detail.discount")}
            value={`- ${formatCurrency(discountTotal, "es-AR", currency)}`}
            hideEditButton
          />
        )}
        {taxTotal > 0 && (
          <DetailsItem
            icon={<BadgeCheck className="size-3.5" />}
            iconVariant="muted"
            label={t("detail.tax")}
            value={formatCurrency(taxTotal, "es-AR", currency)}
            hideEditButton
          />
        )}
        {shippingTotal > 0 && (
          <DetailsItem
            icon={<ShoppingBag className="size-3.5" />}
            iconVariant="muted"
            label={t("detail.shipping")}
            value={formatCurrency(shippingTotal, "es-AR", currency)}
            hideEditButton
          />
        )}
        {/* Payment-method surcharge (point 14) */}
        {surchargeTotal > 0 && (
          <DetailsItem
            icon={<Percent className="size-3.5" />}
            iconVariant="muted"
            label={t("detail.surcharge")}
            value={formatCurrency(surchargeTotal, "es-AR", currency)}
            hideEditButton
          />
        )}
        {paidTotal > 0 && paidTotal < total && (
          <DetailsItem
            icon={<Package className="size-3.5" />}
            iconVariant="primary"
            label={t("detail.paid")}
            value={formatCurrency(paidTotal, "es-AR", currency)}
            hideEditButton
          />
        )}
      </DetailsSection>

      {/* Fulfillment */}
      <DetailsSection title={t("detail.fulfillmentSection")}>
        <DetailsItem
          icon={fulfillmentType ? fulfillmentTypeIcon(fulfillmentType) : <Package className="size-3.5" />}
          iconVariant={fulfillmentStatus === "PENDING" || !fulfillmentStatus ? "muted" : "primary"}
          label={fulfillmentType ? t(`fulfillmentType.${fulfillmentType}` as Parameters<typeof t>[0]) : t("detail.fulfillmentSection")}
          value={fulfillmentStatus ? t(`fulfillmentStatus.${fulfillmentStatus}` as Parameters<typeof t>[0]) : "—"}
          hideEditButton
        />
        <DetailsItem
          icon={<Package className="size-3.5" />}
          iconVariant="primary"
          label={t("detail.itemsSection")}
          value={`${uniqueProductCount} · ${totalUnits} u.`}
          hideEditButton
        />
      </DetailsSection>
    </DetailsCard>
  );
}

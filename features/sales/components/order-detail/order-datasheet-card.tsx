"use client";

import {
  Building2,
  File,
  Package,
  Printer,
  ShoppingBag,
  Trash2,
  Truck,
  Unlink,
  UserRound,
  Wallet,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { MetaItem } from "@/features/global/components/meta-item";
import { Title } from "@/features/global/components/typography/title/title";
import { Text } from "@/features/global/components/typography/text/text";
import { ConfirmDialog } from "@/features/global/components/dialog/confirm-dialog";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { CancelOrderDialog } from "@/features/sales/components/order-detail/cancel-order-dialog";
import { unclaimOrderAction } from "@/features/sales/actions/unclaim-order.action";
import type { OrderDetailSummaryProps } from "@/features/sales/types/order-detail.types";

export function OrderDatasheetCard({
  order,
  subdomain,
}: OrderDetailSummaryProps) {
  const t = useTranslations("orders");
  const pathname = usePathname();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [unclaimOpen, setUnclaimOpen] = useState(false);
  const [isUnclaimPending, startUnclaimTransition] = useTransition();

  const printUrl = `${pathname.replace(/\/$/, "")}/print`;

  const uniqueProductCount = order.items.length;
  const totalUnits = order.items.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );

  const fulfillmentType = order.fulfillments[0]?.type ?? null;
  const fulfillmentLabel = fulfillmentType
    ? t(`fulfillmentType.${fulfillmentType}`)
    : "—";

  const fulfillmentStatus = order.fulfillments[0]?.status ?? null;
  const fulfillmentStatusLabel = fulfillmentStatus
    ? t(`fulfillmentStatus.${fulfillmentStatus}`)
    : "—";

  const fulfillmentIcon =
    fulfillmentType === "DELIVERY" ? (
      <Truck className="h-3.5 w-3.5" />
    ) : fulfillmentType === "PICKUP" ? (
      <ShoppingBag className="h-3.5 w-3.5" />
    ) : (
      <Package className="h-3.5 w-3.5" />
    );

  const isTerminal =
    order.lifecycleStatus === "COMPLETED" ||
    order.lifecycleStatus === "CANCELLED";

  // Only show unclaim when the order is currently linked to a user
  const isClaimed = order.userId !== null;

  function handleUnclaimConfirm() {
    startUnclaimTransition(async () => {
      const result = await unclaimOrderAction({
        orderId: order.id,
        subdomain,
      });

      if (result.hasError) {
        toast.error("No se pudo desclamar la orden. Intentá nuevamente.");
      } else {
        toast.success("La orden fue desvinculada del comprador.");
        setUnclaimOpen(false);
      }
    });
  }

  return (
    <>
      <BaseCard rounded="md" size="sm" padding="none" grainy divided>
        <BaseCardHeader
          icon={<File className="size-4" />}
          title={t("detail.datasheet.title")}
          className="gap-y-0"
          action={
            <Badge variant="outline" size="sm">
              {t(`lifecycleStatus.${order.lifecycleStatus}`)}
            </Badge>
          }
        />

        <BaseCardContent className="flex flex-col gap-4 pb-5">
          {/* Title + subtitle */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-0.5 min-w-0">
              <Title size="sm">
                {t("detail.saleNumber")}
                {order.saleNumber}
              </Title>
              <Text size="xs" className="text-muted-foreground">
                {fulfillmentLabel} · {t("detail.datasheet.products", { count: uniqueProductCount })} · {totalUnits} u.
              </Text>
            </div>
            <div className="shrink-0 flex flex-col items-end gap-px">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground leading-none">
                {t("detail.datasheet.total")}
              </span>
              <span className="text-sm font-bold text-foreground">
                {formatCurrency(order.total, "es-AR", order.currency)}
              </span>
            </div>
          </div>

          {/* Status badges */}
          <div className="flex flex-col gap-1.5">
            <Text size="2xs" className="text-muted-foreground">{t("detail.datasheet.status")}</Text>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="outline" size="sm">
                {t(`lifecycleStatus.${order.lifecycleStatus}`)}
              </Badge>
            </div>
          </div>

          {/* 2×2 MetaItem grid */}
          <div className="flex flex-col divide-y divide-border border rounded-md">
            <div className="flex">
              <MetaItem
                keyLabel={t("detail.datasheet.payment")}
                value={t(`paymentStatus.${order.paymentStatus}`)}
                icon={<Wallet className="h-3.5 w-3.5" />}
                iconVariant={order.paymentStatus === "UNPAID" ? "muted" : "primary"}
              />
              <div className="w-px self-stretch bg-border shrink-0" />
              <MetaItem
                keyLabel={t("detail.datasheet.fulfillment")}
                value={fulfillmentStatusLabel}
                icon={fulfillmentIcon}
                iconVariant={fulfillmentStatus === "PENDING" ? "muted" : "primary"}
              />
            </div>
            <div className="flex">
              <MetaItem
                keyLabel={t("detail.datasheet.items")}
                value={`${uniqueProductCount} prod · ${totalUnits} u.`}
                icon={<Package className="h-3.5 w-3.5" />}
                iconVariant="primary"
              />
              <div className="w-px self-stretch bg-border shrink-0" />
              <MetaItem
                keyLabel={t("detail.datasheet.customer")}
                value={order.customerName ?? t("cardRow.unknownCustomer")}
                icon={<UserRound className="h-3.5 w-3.5" />}
                iconVariant={order.customerName ? "primary" : "muted"}
              />
            </div>
            <div className="flex">
              <MetaItem
                keyLabel={t("detail.datasheet.channel")}
                value={t(`channel.${order.channel}`)}
                icon={<ShoppingBag className="h-3.5 w-3.5" />}
                iconVariant="primary"
              />
              {order.branch && (
                <>
                  <div className="w-px self-stretch bg-border shrink-0" />
                  <MetaItem
                    keyLabel={t("detail.datasheet.branch")}
                    value={order.branch.name}
                    icon={<Building2 className="h-3.5 w-3.5" />}
                    iconVariant="primary"
                  />
                </>
              )}
            </div>
          </div>
        </BaseCardContent>

        <BaseCardFooter align="end">
          <Button variant="outline" size="sm" asChild>
            <a
              href={printUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5"
            >
              <Printer className="size-3.5" />
              {t("detail.actions.print")}
            </a>
          </Button>
          <div className="flex-1" />

          {/* Unclaim button — only for claimed orders */}
          {isClaimed && (
            <Button
              variant="outline"
              size="sm"
              startIcon={<Unlink className="size-3.5" />}
              onClick={() => setUnclaimOpen(true)}
              disabled={isUnclaimPending}
            >
              Desclamar orden
            </Button>
          )}

          {!isTerminal && (
            <Button
              variant="destructive"
              size="sm"
              startIcon={<Trash2 className="size-3.5" />}
              onClick={() => setCancelOpen(true)}
            >
              {t("detail.actions.cancel")}
            </Button>
          )}
        </BaseCardFooter>
      </BaseCard>

      <CancelOrderDialog
        orderId={order.id}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
      />

      {/* Unclaim confirmation dialog */}
      <ConfirmDialog
        open={unclaimOpen}
        onOpenChange={setUnclaimOpen}
        title="¿Desclamar esta orden?"
        description="La orden volverá a estar disponible para que el comprador correcto pueda vincularla desde su cuenta."
        confirmLabel="Confirmar"
        cancelLabel="Cancelar"
        variant="destructive"
        isPending={isUnclaimPending}
        onConfirm={handleUnclaimConfirm}
      />
    </>
  );
}

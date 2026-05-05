"use client";

import {
  Building2,
  File,
  Package,
  Printer,
  ShoppingBag,
  Trash2,
  Truck,
  UserRound,
  Wallet,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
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
import { formatCurrency } from "@/features/global/utils/format-currency";
import { cancelOrderAction } from "@/features/sales/actions/cancel-order.action";
import type { OrderDetailSummaryProps } from "@/features/sales/types/order-detail.types";

export function OrderDatashetCard({
  order,
  subdomain: _subdomain,
}: OrderDetailSummaryProps) {
  const t = useTranslations("orders");
  const tGlobal = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const [isCancelling, setIsCancelling] = useState(false);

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

  const fulfillmentKeyLabel =
    fulfillmentType === "PICKUP" ? "RETIRO" : "ENVÍO";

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

  const handleCancelOrder = async () => {
    if (!window.confirm(t("detail.actions.cancelConfirmation"))) return;
    setIsCancelling(true);
    try {
      const response = await cancelOrderAction({
        orderId: order.id,
        stockReturnMode: "RESTOCK_ALL",
      });
      if (response.hasError) {
        toast.error(response.message);
      } else {
        toast.success(t("detail.actions.cancelSuccess"));
        router.refresh();
      }
    } catch {
      toast.error(tGlobal("global.errors.unexpected"));
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<File className="size-4" />}
        title="Datasheet"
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
              {fulfillmentLabel} · {uniqueProductCount}{" "}
              {uniqueProductCount === 1 ? "producto" : "productos"} · {totalUnits} u.
            </Text>
          </div>
          <div className="shrink-0 flex flex-col items-end gap-px">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground leading-none">
              Total
            </span>
            <span className="text-sm font-bold text-foreground">
              {formatCurrency(order.total, "es-AR", order.currency)}
            </span>
          </div>
        </div>

        {/* Status badges */}
        <div className="flex flex-col gap-1.5">
          <Text size="2xs" className="text-muted-foreground">Estado</Text>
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
              keyLabel="PAGO"
              value={t(`paymentStatus.${order.paymentStatus}`)}
              icon={<Wallet className="h-3.5 w-3.5" />}
              iconVariant={order.paymentStatus === "UNPAID" ? "muted" : "primary"}
            />
            <div className="w-px self-stretch bg-border shrink-0" />
            <MetaItem
              keyLabel={fulfillmentKeyLabel}
              value={fulfillmentStatusLabel}
              icon={fulfillmentIcon}
              iconVariant={fulfillmentStatus === "PENDING" ? "muted" : "primary"}
            />
          </div>
          <div className="flex">
            <MetaItem
              keyLabel="ÍTEMS"
              value={`${uniqueProductCount} prod · ${totalUnits} u.`}
              icon={<Package className="h-3.5 w-3.5" />}
              iconVariant="primary"
            />
            <div className="w-px self-stretch bg-border shrink-0" />
            <MetaItem
              keyLabel="CLIENTE"
              value={order.customerName ?? t("cardRow.unknownCustomer")}
              icon={<UserRound className="h-3.5 w-3.5" />}
              iconVariant={order.customerName ? "primary" : "muted"}
            />
          </div>
          <div className="flex">
            <MetaItem
              keyLabel="CANAL"
              value={t(`channel.${order.channel}`)}
              icon={<ShoppingBag className="h-3.5 w-3.5" />}
              iconVariant="primary"
            />
            {order.branch && (
              <>
                <div className="w-px self-stretch bg-border shrink-0" />
                <MetaItem
                  keyLabel="SUCURSAL"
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
        {!isTerminal && (
          <Button
            variant="destructive"
            size="sm"
            startIcon={<Trash2 className="size-3.5" />}
            onClick={handleCancelOrder}
            disabled={isCancelling}
          >
            {t("detail.actions.cancel")}
          </Button>
        )}
      </BaseCardFooter>
    </BaseCard>
  );
}

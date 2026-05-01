"use client";

import {
  BadgeCheck,
  Building2,
  Calendar,
  Hash,
  Mail,
  MessageSquare,
  MoreHorizontal,
  Phone,
  Printer,
  ReceiptText,
  ShoppingBag,
  StickyNote,
  Tag,
  UserRound,
  Wallet,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCardContent,
  BaseCardFooter,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import {
  DetailHeroCard,
  DetailItem,
} from "@/features/global/components/detail-hero-card";
import { Text } from "@/features/global/components/typography/text/text";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { cancelOrderAction } from "@/features/sales/actions/cancel-order.action";
import { RefundOrderDialog } from "@/features/sales/components/order-detail/refund-order-dialog";
import type { OrderDetailSummaryProps } from "@/features/sales/types/order-detail.types";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/features/shadcn/components/ui/drawer";

export function OrderDetailSummary({
  order,
  subdomain: _subdomain,
}: OrderDetailSummaryProps) {
  const t = useTranslations("orders");
  const tGlobal = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const isMobile = useIsMobile();
  const [isCancelling, setIsCancelling] = useState(false);
  const [isRefundOpen, setIsRefundOpen] = useState(false);

  // Build print URL: replace /orders/[id] suffix with /orders/[id]/print
  // keeping the locale prefix intact from the current pathname
  const printUrl = `${pathname.replace(/\/$/, "")}/print`;

  const { total, subtotal, discountTotal, taxTotal, shippingTotal, paidTotal } =
    order;

  const refundedTotal = order.refunds.reduce(
    (sum, refund) => sum + refund.amount,
    0,
  );
  const refundableAmount = Math.max(0, paidTotal - refundedTotal);
  const canRefund =
    order.lifecycleStatus !== "CANCELLED" && refundableAmount > 0;

  const placedDate = order.placedAt
    ? new Date(order.placedAt).toLocaleDateString("es-AR")
    : null;
  const createdDate = new Date(order.createdAt).toLocaleDateString("es-AR");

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
    } catch (error) {
      toast.error(tGlobal("global.errors.unexpected"));
    } finally {
      setIsCancelling(false);
    }
  };

  const isTerminal =
    order.lifecycleStatus === "COMPLETED" ||
    order.lifecycleStatus === "CANCELLED";

  return (
    <DetailHeroCard divided size={isMobile ? "sm" : "lg"} className="h-full">
      <BaseCardContent className="py-0 flex flex-col gap-4 grow">
        <div className="@container">
          <div className="grid grid-cols-1 pt-2">
            <DetailItem
              iconVariant="primary"
              hover="primary"
              className="pr-1"
              icon={<Hash className="size-4" />}
              label={t("detail.saleNumber")}
              suffix={
                <Text size="xs" className="font-semibold font-mono">
                  #{order.saleNumber}
                </Text>
              }
            />
            <DetailItem
              iconVariant="primary"
              hover="primary"
              className="pr-1"
              icon={<ShoppingBag className="size-4" />}
              label={t("detail.channel")}
              suffix={
                <Badge variant="outline" size="sm">
                  {t(`channel.${order.channel}`)}
                </Badge>
              }
            />
            {order.branch && (
              <DetailItem
                iconVariant="primary"
                hover="primary"
                className="pr-1"
                icon={<Building2 className="h-4 w-4" />}
                label={t("detail.branch")}
                suffix={
                  <Text size="xs" className="font-semibold text-right">
                    {order.branch.name}
                  </Text>
                }
              />
            )}
            <DetailItem
              iconVariant="primary"
              hover="primary"
              className="pr-1"
              icon={<Calendar className="h-4 w-4" />}
              label={t("detail.date")}
              suffix={
                <Text size="xs" className="font-semibold font-mono">
                  {placedDate ?? createdDate}
                </Text>
              }
            />
          </div>
        </div>

        {/* Customer info */}
        <div className="flex flex-col gap-1">
          <DetailItem
            iconVariant="primary"
            hover="primary"
            className="pr-1"
            icon={<UserRound className="h-4 w-4" />}
            label={t("detail.customerName")}
            suffix={
              <Text
                size="xs"
                className={
                  order.customerName
                    ? "font-semibold truncate max-w-36 text-right"
                    : "text-muted-foreground"
                }
              >
                {order.customerName ?? t("cardRow.unknownCustomer")}
              </Text>
            }
          />
          {order.customerEmail && (
            <DetailItem
              iconVariant="primary"
              hover="primary"
              className="pr-1"
              icon={<Mail className="h-4 w-4" />}
              label={t("detail.customerEmail")}
              suffix={
                <Text
                  size="xs"
                  className="font-semibold truncate max-w-36 text-right"
                >
                  {order.customerEmail}
                </Text>
              }
            />
          )}
          {order.customerPhone && (
            <DetailItem
              iconVariant="primary"
              hover="primary"
              className="pr-1"
              icon={<Phone className="h-4 w-4" />}
              label={t("detail.customerPhone")}
              suffix={
                <Text size="xs" className="font-semibold font-mono text-right">
                  {order.customerPhone}
                </Text>
              }
            />
          )}
          {order.notes && (
            <DetailItem
              iconVariant="primary"
              hover="primary"
              className="pr-1"
              icon={<MessageSquare className="h-4 w-4" />}
              label={t("detail.notes")}
              suffix={
                <Text
                  size="xs"
                  className="truncate max-w-36 text-muted-foreground text-right"
                >
                  {order.notes}
                </Text>
              }
            />
          )}
          {order.internalNotes && (
            <DetailItem
              iconVariant="primary"
              hover="primary"
              className="pr-1"
              icon={<StickyNote className="h-4 w-4" />}
              label={t("detail.internalNotes")}
              suffix={
                <Text
                  size="xs"
                  className="truncate max-w-36 text-muted-foreground text-right"
                >
                  {order.internalNotes}
                </Text>
              }
            />
          )}
          {order.user && (
            <DetailItem
              hover="primary"
              className="pr-1"
              icon={<UserRound className="h-4 w-4" />}
              label={t("detail.createdBy")}
              suffix={
                <Text
                  size="xs"
                  className="text-muted-foreground truncate max-w-36 text-right"
                >
                  {order.user.username ?? order.user.email}
                </Text>
              }
            />
          )}
        </div>

        {/* Financial breakdown */}
        <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed">
          <Text size="xs" className="font-semibold text-foreground">
            {t("detail.financials")}
          </Text>
          <div className="flex flex-col gap-1">
            <DetailItem
              iconVariant="primary"
              hover="primary"
              className="pr-1"
              icon={<ReceiptText className="h-4 w-4" />}
              label={t("detail.subtotal")}
              suffix={
                <Text size="xs" className="font-mono">
                  {formatCurrency(subtotal, "es-AR", order.currency)}
                </Text>
              }
            />
            {discountTotal > 0 && (
              <DetailItem
                iconVariant="primary"
                hover="primary"
                className="pr-1"
                icon={<Tag className="h-4 w-4" />}
                label={t("detail.discount")}
                suffix={
                  <Text size="xs" className="font-mono text-destructive">
                    - {formatCurrency(discountTotal, "es-AR", order.currency)}
                  </Text>
                }
              />
            )}
            {taxTotal > 0 && (
              <DetailItem
                iconVariant="primary"
                hover="primary"
                className="pr-1"
                icon={<BadgeCheck className="h-4 w-4" />}
                label={t("detail.tax")}
                suffix={
                  <Text size="xs" className="font-mono">
                    {formatCurrency(taxTotal, "es-AR", order.currency)}
                  </Text>
                }
              />
            )}
            {shippingTotal > 0 && (
              <DetailItem
                iconVariant="primary"
                hover="primary"
                className="pr-1"
                icon={<ShoppingBag className="h-4 w-4" />}
                label={t("detail.shipping")}
                suffix={
                  <Text size="xs" className="font-mono">
                    {formatCurrency(shippingTotal, "es-AR", order.currency)}
                  </Text>
                }
              />
            )}
            <DetailItem
              iconVariant="primary"
              hover="primary"
              className="pr-1"
              icon={<Wallet className="h-4 w-4" />}
              label={t("detail.total")}
              suffix={
                <Text size="sm" className="font-bold font-mono text-primary">
                  {formatCurrency(total, "es-AR", order.currency)}
                </Text>
              }
            />
            {paidTotal > 0 && paidTotal < total && (
              <DetailItem
                iconVariant="primary"
                hover="primary"
                className="pr-1"
                icon={<Wallet className="h-4 w-4" />}
                label={t("detail.paid")}
                suffix={
                  <Text size="xs" className="font-mono text-emerald-600">
                    {formatCurrency(paidTotal, "es-AR", order.currency)}
                  </Text>
                }
              />
            )}
          </div>
        </div>
      </BaseCardContent>

      <RefundOrderDialog
        orderId={order.id}
        currency={order.currency}
        refundableAmount={refundableAmount}
        open={isRefundOpen}
        onOpenChange={setIsRefundOpen}
      />
    </DetailHeroCard>
  );
}

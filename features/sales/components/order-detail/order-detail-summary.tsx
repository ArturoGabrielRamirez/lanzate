"use client";

import {
  BadgeCheck,
  Building2,
  Calendar,
  Download,
  Hash,
  Mail,
  MessageSquare,
  MoreHorizontal,
  Package,
  Phone,
  ReceiptText,
  ShoppingBag,
  StickyNote,
  Tag,
  Truck,
  UserRound,
  Wallet,
} from "lucide-react";
import { usePathname } from 'next/navigation';
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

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
import { InlineShortcut } from '@/features/global/components/keyboard-shortcuts/shortcut-hint';
import { Text } from "@/features/global/components/typography/text/text";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import { formatCurrency } from "@/features/global/utils/format-currency";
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
  const isMobile = useIsMobile();
  const pathname = usePathname();
  const [isRefundOpen, setIsRefundOpen] = useState(false);

  useEffect(() => {
    const handler = () => setIsRefundOpen(true)
    document.addEventListener('order-detail:refund', handler)
    return () => document.removeEventListener('order-detail:refund', handler)
  }, [])

  // Build print URL keeping the locale prefix intact from the current pathname
  const printUrl = `${pathname.replace(/\/$/, '')}/print`;

  useEffect(() => {
    const handler = () => window.open(printUrl, '_blank', 'noopener,noreferrer')
    document.addEventListener('order-detail:print', handler)
    return () => document.removeEventListener('order-detail:print', handler)
  }, [printUrl])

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

  const uniqueProductCount = order.items.length;
  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);

  const fulfillmentType = order.fulfillments[0]?.type;
  const fulfillmentLabel = fulfillmentType
    ? t(`fulfillmentType.${fulfillmentType}`)
    : "—";
  const fulfillmentDetailIcon =
    fulfillmentType === "DELIVERY" ? <Truck className="h-4 w-4" /> :
    fulfillmentType === "PICKUP"   ? <Building2 className="h-4 w-4" /> :
    fulfillmentType === "DIGITAL"  ? <Download className="h-4 w-4" /> :
                                     <Package className="h-4 w-4" />;

  return (
    <DetailHeroCard divided size={isMobile ? "sm" : "lg"} className="h-full">
      <BaseCardContent className="p-0 flex flex-col grow">
        {/* Fulfillment visual */}
        {(() => {
          const type = order.fulfillments[0]?.type;
          const icon =
            type === "DELIVERY" ? <Truck className="size-8 text-primary" /> :
            type === "PICKUP"   ? <Building2 className="size-8 text-primary" /> :
            type === "DIGITAL"  ? <Download className="size-8 text-primary" /> :
                                  <Package className="size-8 text-primary" />;
          const label =
            type
              ? t(`fulfillmentType.${type}`) +
                (type === "PICKUP" && order.branch ? ` · ${order.branch.name}` : "")
              : t("detail.channel") + ` · ${t(`channel.${order.channel}`)}`;
          return (
            <div className="relative h-64 bg-muted/30 md:h-80">
              <div className="relative h-full w-full bg-[size:32px_32px] bg-[linear-gradient(to_right,rgba(0,0,0,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.07)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.07)_1px,transparent_1px)]">
                <div className="absolute left-1/2 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary/15 ring-8 ring-primary/10">
                  {icon}
                </div>
                <div className="absolute inset-x-4 bottom-4 rounded-md border border-border bg-background/90 p-3 text-sm text-muted-foreground shadow-sm backdrop-blur">
                  {label}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Meta + financials */}
        <div className="flex flex-col gap-4 p-3 grow">
          {/* Order meta section */}
          <div className="flex flex-col gap-1.5">
            <Text size="xs" className="font-semibold text-foreground">
              {t("detail.orderInfo")}
            </Text>
            <div className="flex flex-col gap-1">
              <DetailItem
                icon={<Hash className="size-4" />}
                label={t("detail.saleNumber")}
                suffix={
                  <Text size="xs" className="font-semibold font-mono">
                    #{order.saleNumber}
                  </Text>
                }
              />
              <DetailItem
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

          {/* Fulfillment + items section */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed">
            <Text size="xs" className="font-semibold text-foreground">
              {t("detail.fulfillmentSection")}
            </Text>
            <div className="flex flex-col gap-1">
              <DetailItem
                icon={fulfillmentDetailIcon}
                label={fulfillmentType === "PICKUP" ? "Retiro" : "Envío"}
                suffix={
                  <Text size="xs" className="font-semibold">
                    {fulfillmentLabel}
                  </Text>
                }
              />
              <DetailItem
                icon={<Package className="h-4 w-4" />}
                label={t("detail.itemsSection")}
                suffix={
                  <Text size="xs" className="font-semibold font-mono">
                    {uniqueProductCount} prod · {totalUnits} u.
                  </Text>
                }
              />
            </div>
          </div>

          {/* Customer section */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed">
            <Text size="xs" className="font-semibold text-foreground">
              {t("detail.customerSection")}
            </Text>
            <div className="flex flex-col gap-1">
              <DetailItem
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
                  icon={<Mail className="h-4 w-4" />}
                  label={t("detail.customerEmail")}
                  suffix={
                    <Text size="xs" className="font-semibold truncate max-w-36 text-right">
                      {order.customerEmail}
                    </Text>
                  }
                />
              )}
              {order.customerPhone && (
                <DetailItem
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
                  icon={<MessageSquare className="h-4 w-4" />}
                  label={t("detail.notes")}
                  suffix={
                    <Text size="xs" className="truncate max-w-36 text-muted-foreground text-right">
                      {order.notes}
                    </Text>
                  }
                />
              )}
              {order.internalNotes && (
                <DetailItem
                  icon={<StickyNote className="h-4 w-4" />}
                  label={t("detail.internalNotes")}
                  suffix={
                    <Text size="xs" className="truncate max-w-36 text-muted-foreground text-right">
                      {order.internalNotes}
                    </Text>
                  }
                />
              )}
              {order.user && (
                <DetailItem
                  icon={<UserRound className="h-4 w-4" />}
                  label={t("detail.createdBy")}
                  suffix={
                    <Text size="xs" className="text-muted-foreground truncate max-w-36 text-right">
                      {order.user.username ?? order.user.email}
                    </Text>
                  }
                />
              )}
            </div>
          </div>

          {/* Financial breakdown */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed">
            <Text size="xs" className="font-semibold text-foreground">
              {t("detail.financials")}
            </Text>
            <div className="flex flex-col gap-1">
              <DetailItem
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
        </div>
      </BaseCardContent>

      {canRefund && (
        <BaseCardFooter align="end">
          <div className="hidden md:flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setIsRefundOpen(true)}>
              {t("detail.actions.refund")}
              <InlineShortcut keys={['R']} />
            </Button>
          </div>
          <div className="md:hidden">
            <Drawer>
              <DrawerTrigger asChild>
                <Button variant="outline" size="icon">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DrawerTrigger>
              <DrawerContent>
                <DrawerHeader>
                  <DrawerTitle>{t("detail.title", { number: order.saleNumber })}</DrawerTitle>
                </DrawerHeader>
                <div className="flex flex-col gap-2 p-4 pb-8">
                  <Button variant="outline" className="w-full justify-start" onClick={() => setIsRefundOpen(true)}>
                    {t("detail.actions.refund")}
                  </Button>
                </div>
              </DrawerContent>
            </Drawer>
          </div>
        </BaseCardFooter>
      )}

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

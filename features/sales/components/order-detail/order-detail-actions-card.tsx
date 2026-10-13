"use client";

import { ArrowDownCircle, Printer, Trash2, Zap } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { InlineShortcut } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { cancelOrderAction } from "@/features/sales/actions/cancel-order.action";
import { RefundOrderDialog } from "@/features/sales/components/order-detail/refund-order-dialog";
import type { OrderDetailActionsCardProps } from "@/features/sales/types/order-detail.types";

export function OrderDetailActionsCard({
  orderId,
  lifecycleStatus,
  refundableAmount,
  currency,
  canProcessRefunds,
}: OrderDetailActionsCardProps) {
  const t = useTranslations("orders");
  const tGlobal = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const [isRefundOpen, setIsRefundOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const printUrl = `${pathname.replace(/\/$/, "")}/print`;
  // Refunding money is independent from restocking inventory (docs/inventory-cancel-refund.md,
  // hallazgo 6) — a cancelled order can still be refunded as long as there's a balance left.
  const canRefund = refundableAmount > 0;
  const isTerminal = lifecycleStatus === "COMPLETED" || lifecycleStatus === "CANCELLED";

  useEffect(() => {
    const handler = () => setIsRefundOpen(true);
    document.addEventListener("order-detail:refund", handler);
    return () => document.removeEventListener("order-detail:refund", handler);
  }, []);

  useEffect(() => {
    const handler = () => window.open(printUrl, "_blank", "noopener,noreferrer");
    document.addEventListener("order-detail:print", handler);
    return () => document.removeEventListener("order-detail:print", handler);
  }, [printUrl]);

  const handleCancelOrder = async () => {
    const confirmMessage = [
      t("detail.actions.cancelConfirmation"),
      t("detail.actions.cancelRefundNote"),
    ].join("\n\n");
    if (!window.confirm(confirmMessage)) return;
    setIsCancelling(true);
    try {
      const response = await cancelOrderAction({ orderId, stockReturnMode: "RESTOCK_ALL" });
      if (response.hasError) {
        toast.error(translateMessageKey(response.message, tGlobal, tGlobal("global.errors.unexpected")));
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
    <BaseCard rounded="md" size="sm" padding="none" grainy divided className="group">
      <BaseCardHeader
        icon={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            <Zap className="size-4" />
          </span>
        }
        title={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            {t("detail.actionsTitle")}
          </span>
        }
      />
      <BaseCardContent className="flex flex-col gap-2">
        <Button variant="outline" size="sm" className="justify-start" asChild>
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
        {canRefund && (
          <>
            <Button
              variant="secondary"
              size="sm"
              className="justify-start"
              startIcon={<ArrowDownCircle className="size-3.5" />}
              onClick={() => setIsRefundOpen(true)}
            >
              {t("detail.actions.refund")}
              <InlineShortcut keys={["R"]} />
            </Button>
            {lifecycleStatus === "CANCELLED" && (
              <p className="px-1 text-xs text-muted-foreground">
                {t("detail.cancelledRefundNotice")}
              </p>
            )}
          </>
        )}
        {!isTerminal && (
          <Button
            variant="destructive"
            size="sm"
            className="justify-start"
            startIcon={<Trash2 className="size-3.5" />}
            onClick={handleCancelOrder}
            disabled={isCancelling}
          >
            {t("detail.actions.cancel")}
          </Button>
        )}
      </BaseCardContent>

      <RefundOrderDialog
        orderId={orderId}
        currency={currency}
        refundableAmount={refundableAmount}
        open={isRefundOpen}
        onOpenChange={setIsRefundOpen}
      />
    </BaseCard>
  );
}

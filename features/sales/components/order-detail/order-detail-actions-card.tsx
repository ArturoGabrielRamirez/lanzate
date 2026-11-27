"use client";

import { ArrowDownCircle, FileText, PackageCheck, Printer, Trash2, Zap } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { InlineShortcut } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import { Text } from "@/features/global/components/typography/text/text";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { CancelOrderDialog } from "@/features/sales/components/order-detail/cancel-order-dialog";
import { OrderRefundDialog } from "@/features/sales/components/order-detail/order-refund-dialog";
import { PanelRefundItemsDialog } from "@/features/sales/components/order-detail/panel-refund-items-dialog";
import { ReopenOrderButton } from "@/features/sales/components/order-detail/reopen-order-button";
import { ORDER_DETAIL_NO_CASH_CONTEXT } from "@/features/sales/constants/order-detail-cash.constants";
import type { OrderDetailActionsCardProps } from "@/features/sales/types/order-detail.types";
import { isMpApiRefundablePayment } from "@/features/sales/utils/mp-payment-kind";
import { pickDefaultRefundCashSource } from "@/features/sales/utils/order-detail-cash";

export function OrderDetailActionsCard({
  orderId,
  lifecycleStatus,
  refundableAmount,
  currency,
  canProcessRefunds,
  refundableEntries,
  refundLines,
  hasSucceededRefund,
  panelRefunds,
  hasHandedOverGoods,
  reopen,
  cashContext = ORDER_DETAIL_NO_CASH_CONTEXT,
}: OrderDetailActionsCardProps) {
  const t = useTranslations("orders");
  const pathname = usePathname();
  const [isRefundOpen, setIsRefundOpen] = useState(false);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [panelRefundId, setPanelRefundId] = useState<string | null>(null);
  const panelRefund = panelRefunds.find((refund) => refund.id === panelRefundId) ?? null;

  const basePath = pathname.replace(/\/$/, "");
  const printUrl = `${basePath}/print`;
  const refundReceiptUrl = `${basePath}/refund-receipt`;
  // Refunding money is independent from restocking inventory (docs/inventory-cancel-refund.md,
  // hallazgo 6) — a cancelled order can still be refunded as long as there's a balance left.
  const canRefund = refundableAmount > 0;
  const isTerminal = lifecycleStatus === "COMPLETED" || lifecycleStatus === "CANCELLED";
  // Only a Mercado Pago payment with a payment number goes back through MP; a
  // hand-typed one is given back by hand like a transfer (sales-bajo-mp-payment-change.md)
  const hasMercadoPagoPayment = refundableEntries.some((e) => isMpApiRefundablePayment(e));
  // What's charged in person (not MercadoPago) and still owed back, capped by
  // what the order owes overall — same rule as getOrderLocalRefundableAmountData,
  // this copy is only for display before opening the dialog (the "seña al cancelar" bajo)
  const localEntries = refundableEntries.filter((e) => !isMpApiRefundablePayment(e));
  const localRefundableAmount = Math.min(
    localEntries.reduce((sum, e) => sum + e.remainingAmount, 0),
    refundableAmount,
  );
  // Where the deposit given back starts (cash registers §6.2): the drawer only
  // with an open shift and a cash deposit
  const depositDefaultCashSource = pickDefaultRefundCashSource(
    localEntries.filter((e) => e.remainingAmount > 0).map((e) => e.method),
    cashContext,
  );

  // The R shortcut opens the dialog only when the button is shown: without
  // "Procesar reembolsos" the server rejects the refund (stage 20 manual test),
  // and with nothing left there is nothing to give back
  const isRefundOffered = canRefund && canProcessRefunds;
  useEffect(() => {
    if (!isRefundOffered) return;
    const handler = () => setIsRefundOpen(true);
    document.addEventListener("order-detail:refund", handler);
    return () => document.removeEventListener("order-detail:refund", handler);
  }, [isRefundOffered]);

  useEffect(() => {
    const handler = () => window.open(printUrl, "_blank", "noopener,noreferrer");
    document.addEventListener("order-detail:print", handler);
    return () => document.removeEventListener("order-detail:print", handler);
  }, [printUrl]);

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
        {hasSucceededRefund && (
          <Button variant="outline" size="sm" className="justify-start" asChild>
            <a
              href={refundReceiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5"
            >
              <FileText className="size-3.5" />
              {t("detail.actions.printRefundReceipt")}
            </a>
          </Button>
        )}
        {/* Refunds made in the MercadoPago panel: the money is in, the products still have to be marked (A1-MP) */}
        {canProcessRefunds &&
          panelRefunds.map((refund) => (
            <div
              key={refund.id}
              className="flex flex-col gap-1.5 rounded-md border border-dashed border-muted-foreground/30 bg-muted/30 px-3 py-2 text-xs text-muted-foreground"
            >
              <Text size="inherit" tone="inherit">{t("detail.panelRefunds.description", { amount: formatCurrency(refund.amount, "es-AR", currency) })}</Text>
              <Button
                variant="outline"
                size="xs"
                className="self-start"
                startIcon={<PackageCheck className="size-3.5" />}
                onClick={() => setPanelRefundId(refund.id)}
              >
                {t("detail.panelRefunds.button")}
              </Button>
            </div>
          ))}
        {/* Shown while there's balance left, so a sale can be returned in several visits (audit A1) */}
        {isRefundOffered && (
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
              <Text size="caption" className="px-1">
                {t("detail.cancelledRefundNotice")}
              </Text>
            )}
          </>
        )}
        {!isTerminal && (
          <Button
            variant="destructive"
            size="sm"
            className="justify-start"
            startIcon={<Trash2 className="size-3.5" />}
            onClick={() => setIsCancelOpen(true)}
          >
            {t("detail.actions.cancel")}
          </Button>
        )}
        {/* A payment arrived after cancelling (MP webhook or a late transfer): reopen it (M23) */}
        {reopen && <ReopenOrderButton orderId={orderId} blocker={reopen.blocker} />}
      </BaseCardContent>

      <OrderRefundDialog
        orderId={orderId}
        currency={currency}
        refundableAmount={refundableAmount}
        entries={refundableEntries}
        refundLines={refundLines}
        canProcessRefunds={canProcessRefunds}
        open={isRefundOpen}
        onOpenChange={setIsRefundOpen}
        cashContext={cashContext}
      />
      {panelRefund && (
        <PanelRefundItemsDialog
          orderId={orderId}
          refund={panelRefund}
          currency={currency}
          lines={refundLines}
          open={!!panelRefund}
          onOpenChange={(open) => !open && setPanelRefundId(null)}
        />
      )}
      <CancelOrderDialog
        orderId={orderId}
        open={isCancelOpen}
        onOpenChange={setIsCancelOpen}
        hasMercadoPagoPayment={hasMercadoPagoPayment}
        hasHandedOverGoods={hasHandedOverGoods}
        localRefundableAmount={localRefundableAmount}
        canProcessRefunds={canProcessRefunds}
        currency={currency}
        cashContext={cashContext}
        defaultCashSource={depositDefaultCashSource}
      />
    </BaseCard>
  );
}

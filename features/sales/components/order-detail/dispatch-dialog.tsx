"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/features/global/components/dialog/confirm-dialog";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Form, InputField } from "@/features/global/components/form";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { updateOrderFulfillmentAction } from "@/features/sales/actions/update-order-fulfillment.action";
import { dispatchOrderSchema } from "@/features/sales/schemas/order-management.schema";
import type { DispatchDialogProps, HandoverConfirmations, HandoverPrompt } from "@/features/sales/types/order-detail.types";
import type { DispatchOrderFormValues } from "@/features/sales/types/order-management.types";
import { confirmHandoverPrompt, getHandoverPrompt } from "@/features/sales/utils/handover-prompt";

import type { Resolver } from "react-hook-form";

export function DispatchDialog({
  orderId,
  fulfillmentId,
  open,
  onOpenChange,
  onSuccess,
}: DispatchDialogProps) {
  const t = useTranslations("orders");
  const tGlobal = useTranslations();
  const [handoverPrompt, setHandoverPrompt] = useState<{
    data: DispatchOrderFormValues;
    prompt: HandoverPrompt;
    confirmations: HandoverConfirmations;
  } | null>(null);
  const [isConfirming, startConfirm] = useTransition();

  /**
   * Dispatch again with the question answered: expired units nobody confirmed
   * (M10) or an order that isn't charged (D7). If the server asks the other
   * one next, it's asked too, keeping the answers already given.
   */
  function dispatchConfirmed() {
    const pending = handoverPrompt;
    if (!pending) return;
    const confirmations = confirmHandoverPrompt(pending.prompt, pending.confirmations);
    startConfirm(async () => {
      const result = await updateOrderFulfillmentAction(orderId, {
        fulfillmentId,
        deliveryStatus: "IN_TRANSIT",
        carrier: pending.data.carrier,
        trackingNumber: pending.data.trackingNumber,
        ...confirmations,
      });
      const next = getHandoverPrompt(result);
      if (next) {
        setHandoverPrompt({ data: pending.data, prompt: next, confirmations });
        return;
      }
      setHandoverPrompt(null);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tGlobal, tGlobal("global.errors.unexpected"), result.messageValues));
        return;
      }
      toast.success(translateMessageKey(result.message, tGlobal, t("detail.actions.confirmDispatch"), result.messageValues));
      onOpenChange(false);
      if (onSuccess) onSuccess();
    });
  }

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-primary" />
            {t("detail.actions.dispatch")}
          </DialogTitle>
          <DialogDescription>
            {t("detail.dispatchDescription")}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>

          <Form<DispatchOrderFormValues>
            resolver={yupResolver(dispatchOrderSchema) as Resolver<DispatchOrderFormValues>}
            formAction={async (data) => {
              const result = await updateOrderFulfillmentAction(orderId, {
                fulfillmentId,
                deliveryStatus: "IN_TRANSIT",
                carrier: data.carrier,
                trackingNumber: data.trackingNumber,
              });
              // The goods leave the store now: expired units nobody confirmed (M10)
              // or an order not charged yet (D7) are asked about
              const prompt = getHandoverPrompt(result);
              if (prompt) setHandoverPrompt({ data, prompt, confirmations: {} });
              return result;
            }}
            onSuccess={() => {
              onOpenChange(false);
              if (onSuccess) onSuccess();
            }}
            contentButton={t("detail.actions.confirmDispatch")}
            footer="dialog"
            submitAction="confirm"
          >
            <div className="space-y-4 py-4">
              <InputField
                name="carrier"
                label={t("detail.carrier")}
                placeholder={t("detail.carrierPlaceholder")}
                isRequired
                autoFocus
              />
              <InputField
                name="trackingNumber"
                label={t("detail.trackingNumber")}
                placeholder={t("detail.trackingPlaceholder")}
                isRequired
              />
            </div>
          </Form>
        </DialogBody>
      </DialogContent>

      <ConfirmDialog
        open={handoverPrompt !== null}
        onOpenChange={(isOpen) => { if (!isOpen && !isConfirming) setHandoverPrompt(null) }}
        title={handoverPrompt?.prompt.kind === "unpaid" ? t("detail.unpaidHandover.title") : t("detail.expiredHandover.title")}
        description={
          handoverPrompt?.prompt.kind === "unpaid"
            ? t("detail.unpaidHandover.description", {
                step: handoverPrompt.prompt.step,
                amount: formatCurrency(handoverPrompt.prompt.amount),
              })
            : t("detail.expiredHandover.description", {
                products: handoverPrompt?.prompt.kind === "expired" ? handoverPrompt.prompt.products : "",
              })
        }
        confirmLabel={handoverPrompt?.prompt.kind === "unpaid" ? t("detail.unpaidHandover.confirm") : t("detail.expiredHandover.confirm")}
        isPending={isConfirming}
        onConfirm={dispatchConfirmed}
      />
    </Dialog>
  );
}

"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/features/global/components/dialog/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Form, InputField } from "@/features/global/components/form";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { updateOrderFulfillmentAction } from "@/features/sales/actions/update-order-fulfillment.action";
import { ORDER_ERROR_MESSAGES } from "@/features/sales/constants/messages";
import { dispatchOrderSchema } from "@/features/sales/schemas/order-management.schema";
import type { DispatchDialogProps } from "@/features/sales/types/order-detail.types";
import type { DispatchOrderFormValues } from "@/features/sales/types/order-management.types";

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
  const [handoverPrompt, setHandoverPrompt] = useState<{ data: DispatchOrderFormValues; products: string } | null>(null);
  const [isConfirming, startConfirm] = useTransition();

  /** Dispatch again, with the expired units acknowledged by whoever hands the order over (M10). */
  function dispatchConfirmed() {
    const prompt = handoverPrompt;
    if (!prompt) return;
    startConfirm(async () => {
      const result = await updateOrderFulfillmentAction(orderId, {
        fulfillmentId,
        status: "IN_PROGRESS",
        deliveryStatus: "IN_TRANSIT",
        carrier: prompt.data.carrier,
        trackingNumber: prompt.data.trackingNumber,
        confirmExpiredHandover: true,
      });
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

        <Form<DispatchOrderFormValues>
          resolver={yupResolver(dispatchOrderSchema) as Resolver<DispatchOrderFormValues>}
          formAction={async (data) => {
            const result = await updateOrderFulfillmentAction(orderId, {
              fulfillmentId,
              status: "IN_PROGRESS",
              deliveryStatus: "IN_TRANSIT",
              carrier: data.carrier,
              trackingNumber: data.trackingNumber,
            });
            // The goods leave the store now (M10): expired units nobody confirmed are asked about
            if (result.hasError && result.message === ORDER_ERROR_MESSAGES.EXPIRED_HANDOVER_CONFIRMATION_REQUIRED) {
              setHandoverPrompt({ data, products: String(result.messageValues?.products ?? "") });
            }
            return result;
          }}
          onSuccess={() => {
            onOpenChange(false);
            if (onSuccess) onSuccess();
          }}
          contentButton={t("detail.actions.confirmDispatch")}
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
      </DialogContent>

      <ConfirmDialog
        open={handoverPrompt !== null}
        onOpenChange={(isOpen) => { if (!isOpen && !isConfirming) setHandoverPrompt(null) }}
        title={t("detail.expiredHandover.title")}
        description={t("detail.expiredHandover.description", { products: handoverPrompt?.products ?? "" })}
        confirmLabel={t("detail.expiredHandover.confirm")}
        isPending={isConfirming}
        onConfirm={dispatchConfirmed}
      />
    </Dialog>
  );
}

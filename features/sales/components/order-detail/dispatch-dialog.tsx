"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Truck } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Form, InputField } from "@/features/global/components/form";
import { updateOrderFulfillmentAction } from "@/features/sales/actions/update-order-fulfillment.action";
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
            return await updateOrderFulfillmentAction(orderId, {
              fulfillmentId,
              status: "IN_PROGRESS",
              deliveryStatus: "IN_TRANSIT",
              carrier: data.carrier,
              trackingNumber: data.trackingNumber,
            });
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
    </Dialog>
  );
}

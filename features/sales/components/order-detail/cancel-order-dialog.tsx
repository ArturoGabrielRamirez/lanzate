"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { AlertTriangle, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";


import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Form, InputField, SelectField } from "@/features/global/components/form";
import { cancelOrderAction } from "@/features/sales/actions/cancel-order.action";
import { cancelOrderSchema } from "@/features/sales/schemas/order-management.schema";
import type { CancelOrderDialogProps } from "@/features/sales/types/order-detail.types";
import type { CancelOrderFormValues } from "@/features/sales/types/order-management.types";
import { useRouter } from "@/i18n/navigation";

import type { Resolver } from "react-hook-form";

export function CancelOrderDialog({
  orderId,
  open,
  onOpenChange,
  hasMercadoPagoPayment,
  hasHandedOverGoods,
}: CancelOrderDialogProps) {
  const t = useTranslations("orders");
  const router = useRouter();

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trash2 className="h-5 w-5 text-destructive" />
            {t("detail.actions.cancelOrder")}
          </DialogTitle>
          <DialogDescription>
            {t("detail.cancel.description")}
          </DialogDescription>
        </DialogHeader>

        <Form<CancelOrderFormValues>
          resolver={yupResolver(cancelOrderSchema) as Resolver<CancelOrderFormValues>}
          formAction={async (data) => {
            return await cancelOrderAction({
              orderId,
              reasonText: data.reasonText ?? undefined,
              stockReturnMode: data.stockReturnMode as "RESTOCK_ALL" | "NONE",
            });
          }}
          onSuccess={() => {
            router.refresh();
            onOpenChange(false);
          }}
          contentButton={t("detail.actions.cancelConfirm")}
          submitButtonVariant="destructive"
          defaultValues={{
            stockReturnMode: "RESTOCK_ALL",
            reasonText: "",
          }}
        >
          {hasMercadoPagoPayment && (
            <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <p className="text-sm text-amber-800 dark:text-amber-300">
                {t("detail.cancel.mpRefundWarning")}
              </p>
            </div>
          )}
          {hasHandedOverGoods && (
            <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <p className="text-sm text-amber-800 dark:text-amber-300">
                {t("detail.cancel.handedOverWarning")}
              </p>
            </div>
          )}
          <div className="space-y-4 py-4">
            <SelectField
              name="stockReturnMode"
              label={t("detail.cancel.stockReturnModeLabel")}
              isRequired
              options={[
                { value: "RESTOCK_ALL", label: t("detail.cancel.restockAll") },
                { value: "NONE", label: t("detail.cancel.noRestock") },
              ]}
            />
            <InputField
              name="reasonText"
              label={t("detail.cancel.reasonLabel")}
              placeholder=""
              as="textarea"
              rows={3}
            />
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

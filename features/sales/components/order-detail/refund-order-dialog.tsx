"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { ArrowDownCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Form, InputField, NumberField, SwitchField } from "@/features/global/components/form";
import { createOrderRefundAction } from "@/features/sales/actions/create-order-refund.action";
import { refundOrderSchema } from "@/features/sales/schemas/order-management.schema";
import type { RefundOrderDialogProps } from "@/features/sales/types/order-detail.types";
import type { RefundOrderFormValues } from "@/features/sales/types/order-management.types";

import type { Resolver } from "react-hook-form";

export function RefundOrderDialog({
  orderId,
  currency,
  refundableAmount,
  open,
  onOpenChange,
  onSuccess,
}: RefundOrderDialogProps) {
  const router = useRouter();
  const t = useTranslations("orders");

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowDownCircle className="h-5 w-5 text-primary" />
            {t("detail.actions.refund")}
          </DialogTitle>
          <DialogDescription>
            {t("detail.refundDescription", {
              amount: refundableAmount.toLocaleString('es-AR', {
                style: 'currency',
                currency,
              }),
            })}
          </DialogDescription>
        </DialogHeader>

        <Form<RefundOrderFormValues>
          resolver={yupResolver(refundOrderSchema) as Resolver<RefundOrderFormValues>}
          formAction={async (data) => {
            return await createOrderRefundAction({
              orderId,
              amount: data.amount,
              reason: data.reason,
              stockReturnMode: data.itemsReturned ? 'RESTOCK_ALL' : 'NONE',
            });
          }}
          onSuccess={() => {
            onOpenChange(false);
            if (onSuccess) onSuccess();
            router.refresh();
          }}
          contentButton={t("detail.actions.confirmRefund")}
          defaultValues={{
            amount: refundableAmount,
            reason: '',
            itemsReturned: false,
          }}
        >
          <div className="space-y-4 py-4">
            <NumberField
              name="amount"
              label={t("detail.paymentAmount")}
              placeholder="0.00"
              isRequired
              autoFocus
            />
            <InputField
              name="reason"
              label={t("detail.refundReason")}
              placeholder={t("detail.refundReasonPlaceholder")}
              as="textarea"
              rows={4}
            />
            <SwitchField
              name="itemsReturned"
              label={t("detail.itemsReturned")}
              description={t("detail.itemsReturnedDescription")}
            />
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Wallet } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Form, InputField, NumberField, SelectField } from "@/features/global/components/form";
import { addOrderPaymentAction } from "@/features/sales/actions/add-order-payment.action";
import { MANUAL_PAYMENT_METHOD_VALUES } from "@/features/sales/constants/payment-methods";
import { addOrderPaymentSchema } from "@/features/sales/schemas/order-management.schema";
import type { AddPaymentDialogProps } from "@/features/sales/types/order-detail.types";
import type { AddOrderPaymentFormValues } from "@/features/sales/types/order-management.types";

import type { Resolver } from "react-hook-form";

export function AddPaymentDialog({
  orderId,
  total,
  paidTotal,
  currency,
  open,
  onOpenChange,
  onSuccess,
  branchPaymentMethods,
  lockAmount = false,
}: AddPaymentDialogProps) {
  const t = useTranslations("orders");
  const pendingAmount = total - paidTotal;

  const paymentMethods =
    branchPaymentMethods && branchPaymentMethods.length > 0
      ? branchPaymentMethods
          .filter((m) => m.isEnabled)
          .map((m) => ({
            label: m.label ?? t(`paymentMethod.${m.method}`),
            value: m.method,
          }))
      : MANUAL_PAYMENT_METHOD_VALUES.map((method) => ({
          label: t(`paymentMethod.${method}`),
          value: method,
        }));

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" />
            {t("detail.actions.addPayment")}
          </DialogTitle>
          <DialogDescription>
            {t("detail.addPaymentDescription", {
              pending: pendingAmount.toLocaleString('es-AR', { style: 'currency', currency })
            })}
          </DialogDescription>
        </DialogHeader>

        <Form<AddOrderPaymentFormValues>
          resolver={yupResolver(addOrderPaymentSchema) as Resolver<AddOrderPaymentFormValues>}
          formAction={async (data) => {
            return await addOrderPaymentAction({
              orderId,
              payments: [{ method: data.method, amount: data.amount }],
              reference: data.reference ?? undefined,
            });
          }}
          onSuccess={() => {
            onOpenChange(false);
            if (onSuccess) onSuccess();
          }}
          contentButton={t("detail.actions.confirmPayment")}
          defaultValues={{
            amount: pendingAmount > 0 ? pendingAmount : 0,
            method: "CASH",
            reference: "",
          }}
        >
          <div className="space-y-4 py-4">
            <NumberField
              name="amount"
              label={t("detail.paymentAmount")}
              placeholder="0.00"
              isRequired
              autoFocus={!lockAmount}
              disabled={lockAmount}
              description={lockAmount ? t("detail.lockedAmountHint") : undefined}
            />
            <SelectField
              name="method"
              label={t("detail.paymentMethod")}
              options={paymentMethods}
              isRequired
            />
            <InputField
              name="reference"
              label={t("detail.paymentReference")}
              placeholder={t("detail.paymentReferencePlaceholder")}
              maxLength={80}
            />
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { ArrowLeftRight } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Form, SelectField } from "@/features/global/components/form";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { changeOrderPaymentMethodAction } from "@/features/sales/actions/change-order-payment-method.action";
import { ALL_PAYMENT_METHODS, CHANGEABLE_PAYMENT_METHOD_VALUES } from "@/features/sales/constants/payment-methods";
import { changeOrderPaymentMethodSchema } from "@/features/sales/schemas/order-management.schema";
import type { ChangePaymentMethodDialogProps } from "@/features/sales/types/order-detail.types";
import type { ChangeOrderPaymentMethodFormValues } from "@/features/sales/types/order-management.types";
import { paymentMethodKey, splitPaymentMethodKey } from "@/features/sales/utils/payment-method-key";
import type { BranchPaymentMethodRow } from "@/features/stores/types/branch-payment-methods.types";

import type { Resolver } from "react-hook-form";

export function ChangePaymentMethodDialog({
  orderId,
  payment,
  currency,
  open,
  onOpenChange,
  branchPaymentMethods,
}: ChangePaymentMethodDialogProps) {
  const t = useTranslations("orders");

  const methodOptions =
    branchPaymentMethods && branchPaymentMethods.length > 0
      ? branchPaymentMethods
          .filter((m) => m.isEnabled && (CHANGEABLE_PAYMENT_METHOD_VALUES as readonly string[]).includes(m.method))
          // One option per method — each custom "Otro" method by its key (sales-bajo-custom-method-surcharge.md)
          .map((m: BranchPaymentMethodRow) => ({
            label: m.label ?? t(`paymentMethod.${m.method}`),
            value: paymentMethodKey(m),
          }))
      : CHANGEABLE_PAYMENT_METHOD_VALUES.map((method) => ({
          label: t(`paymentMethod.${method}`),
          value: method,
        }));

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-primary" />
            {t("detail.actions.changePaymentMethod")}
          </DialogTitle>
          <DialogDescription>
            {t("detail.changeMethodDescription", {
              amount: formatCurrency(payment.amount, "es-AR", currency),
            })}
          </DialogDescription>
        </DialogHeader>

        <Form<ChangeOrderPaymentMethodFormValues>
          resolver={yupResolver(changeOrderPaymentMethodSchema) as Resolver<ChangeOrderPaymentMethodFormValues>}
          formAction={async (data) => {
            const { method, customKey } = splitPaymentMethodKey(data.method, ALL_PAYMENT_METHODS);
            return await changeOrderPaymentMethodAction({
              orderId,
              paymentId: payment.id,
              newMethod: method as typeof CHANGEABLE_PAYMENT_METHOD_VALUES[number],
              ...(customKey ? { newCustomKey: customKey } : {}),
            });
          }}
          onSuccess={() => {
            onOpenChange(false);
          }}
          contentButton={t("detail.actions.confirmChangeMethod")}
          defaultValues={{
            // A payment of a deleted custom method opens with nothing chosen
            method: paymentMethodKey(payment),
          }}
        >
          <div className="py-4">
            <SelectField
              name="method"
              label={t("detail.paymentMethod")}
              options={methodOptions}
              isRequired
            />
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

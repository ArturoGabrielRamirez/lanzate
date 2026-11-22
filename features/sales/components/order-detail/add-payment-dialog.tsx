"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Wallet } from "lucide-react";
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
import { Form, InputField, NumberField, SelectField } from "@/features/global/components/form";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { addOrderPaymentAction } from "@/features/sales/actions/add-order-payment.action";
import { ORDER_ERROR_MESSAGES } from "@/features/sales/constants/messages";
import { ALL_PAYMENT_METHODS, MANUAL_PAYMENT_METHOD_VALUES } from "@/features/sales/constants/payment-methods";
import { addOrderPaymentSchema } from "@/features/sales/schemas/order-management.schema";
import type { AddPaymentDialogProps } from "@/features/sales/types/order-detail.types";
import type { AddOrderPaymentFormValues } from "@/features/sales/types/order-management.types";
import { paymentMethodKey, splitPaymentMethodKey } from "@/features/sales/utils/payment-method-key";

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
  cashBlocked = false,
}: AddPaymentDialogProps) {
  const t = useTranslations("orders");
  const tGlobal = useTranslations();
  const pendingAmount = total - paidTotal;
  // Charging an order not picked up yet that takes expired units (M10): the
  // same question as the POS checkout, then the same payment again, confirmed
  const [expiredPrompt, setExpiredPrompt] = useState<{
    data: AddOrderPaymentFormValues;
    variantId: string;
    product: string;
    count: number;
    confirmedIds: string[];
  } | null>(null);
  const [isConfirming, startConfirm] = useTransition();

  function chargeConfirmed() {
    const prompt = expiredPrompt;
    if (!prompt) return;
    const confirmedIds = [...prompt.confirmedIds, prompt.variantId];
    startConfirm(async () => {
      const result = await addOrderPaymentAction({
        orderId,
        payments: [toPayment(prompt.data)],
        reference: prompt.data.reference ?? undefined,
        confirmExpiredVariantIds: confirmedIds,
      });
      if (result.hasError && result.message === ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED) {
        // Another variant of the same order also has expired units: ask for that one too
        const values = result.messageValues ?? {};
        setExpiredPrompt({ ...prompt, variantId: String(values.variantId ?? ''), product: String(values.product ?? ''), count: Number(values.count ?? 0), confirmedIds });
        return;
      }
      setExpiredPrompt(null);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tGlobal, tGlobal("global.errors.unexpected"), result.messageValues));
        return;
      }
      toast.success(translateMessageKey(result.message, tGlobal, t("detail.actions.confirmPayment"), result.messageValues));
      onOpenChange(false);
      if (onSuccess) onSuccess();
    });
  }

  // One option per method — each custom "Otro" method by its key — and only
  // the in-person ones: Mercado Pago goes through its QR or link, and the
  // server rejects it here (sales-bajo-custom-method-surcharge.md, O1)
  const availableMethods =
    branchPaymentMethods && branchPaymentMethods.length > 0
      ? branchPaymentMethods
          .filter((m) => m.isEnabled && (MANUAL_PAYMENT_METHOD_VALUES as readonly string[]).includes(m.method))
          .map((m) => ({
            label: m.label ?? t(`paymentMethod.${m.method}`),
            value: paymentMethodKey(m),
          }))
      : MANUAL_PAYMENT_METHOD_VALUES.map((method) => ({
          label: t(`paymentMethod.${method}`),
          value: method,
        }));
  // Cash registers (P3 (b), §6.2): an employee without an open shift in
  // "Obligatorio" can't take cash here — the server rejects it — so "Efectivo"
  // is left out and explained (SelectField has no disabled options)
  const paymentMethods = cashBlocked ? availableMethods.filter((m) => m.value !== "CASH") : availableMethods;
  const defaultMethod = cashBlocked ? (paymentMethods[0]?.value ?? "") : "CASH";

  /** The form's method key → what the payment carries (a custom method: OTHER + its key). */
  const toPayment = (data: AddOrderPaymentFormValues) => {
    const { method, customKey } = splitPaymentMethodKey(data.method, ALL_PAYMENT_METHODS);
    return {
      method: method as (typeof MANUAL_PAYMENT_METHOD_VALUES)[number],
      ...(customKey ? { customKey } : {}),
      amount: data.amount,
    };
  };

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
        <DialogBody>

          <Form<AddOrderPaymentFormValues>
            resolver={yupResolver(addOrderPaymentSchema) as Resolver<AddOrderPaymentFormValues>}
            formAction={async (data) => {
              const result = await addOrderPaymentAction({
                orderId,
                payments: [toPayment(data)],
                reference: data.reference ?? undefined,
              });
              if (result.hasError && result.message === ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED) {
                const values = result.messageValues ?? {};
                setExpiredPrompt({ data, variantId: String(values.variantId ?? ''), product: String(values.product ?? ''), count: Number(values.count ?? 0), confirmedIds: [] });
              }
              return result;
            }}
            onSuccess={() => {
              onOpenChange(false);
              if (onSuccess) onSuccess();
            }}
            contentButton={t("detail.actions.confirmPayment")}
            footer="dialog"
            submitAction="confirm"
            defaultValues={{
              amount: pendingAmount > 0 ? pendingAmount : 0,
              method: defaultMethod,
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
                description={cashBlocked ? t("detail.cash.counterCashBlocked") : undefined}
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
        </DialogBody>
      </DialogContent>

      <ConfirmDialog
        open={expiredPrompt !== null}
        onOpenChange={(isOpen) => { if (!isOpen && !isConfirming) setExpiredPrompt(null) }}
        title={tGlobal("store.sales.pos.expiredConfirm.title")}
        description={`${tGlobal("store.sales.pos.expiredConfirm.line", { product: expiredPrompt?.product ?? "", count: expiredPrompt?.count ?? 0 })} ${tGlobal("store.sales.pos.expiredConfirm.question")}`}
        confirmLabel={tGlobal("store.sales.pos.expiredConfirm.confirm")}
        isPending={isConfirming}
        onConfirm={chargeConfirmed}
      />
    </Dialog>
  );
}

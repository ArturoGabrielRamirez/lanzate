"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { AlertTriangle, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";


import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Form, InputField, SelectField } from "@/features/global/components/form";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { cancelOrderAction } from "@/features/sales/actions/cancel-order.action";
import { RefundCashSourceField } from "@/features/sales/components/order-detail/refund-cash-source-field";
import { ORDER_DETAIL_NO_CASH_CONTEXT } from "@/features/sales/constants/order-detail-cash.constants";
import { cancelOrderSchema } from "@/features/sales/schemas/order-management.schema";
import type { CancelOrderDialogProps } from "@/features/sales/types/order-detail.types";
import type { CancelOrderFormValues } from "@/features/sales/types/order-management.types";
import { showsCashRegisters } from "@/features/sales/utils/order-detail-cash";
import { useRouter } from "@/i18n/navigation";

import type { RefundCashSource } from "@prisma/client";
import type { Resolver } from "react-hook-form";

export function CancelOrderDialog({
  orderId,
  open,
  onOpenChange,
  hasMercadoPagoPayment,
  hasHandedOverGoods,
  localRefundableAmount,
  canProcessRefunds,
  currency,
  cashContext = ORDER_DETAIL_NO_CASH_CONTEXT,
  defaultCashSource = "OUTSIDE_DRAWER",
}: CancelOrderDialogProps) {
  const t = useTranslations("orders");
  const router = useRouter();
  const hasDeposit = localRefundableAmount > 0;
  const depositAmountText = formatCurrency(localRefundableAmount, "es-AR", currency);
  // Cash registers (§4.10, §6.2): where the deposit given back comes from.
  // With "Sin cajas" nothing is asked and nothing is sent, as before
  const showCashSource = showsCashRegisters(cashContext);
  const [cashSource, setCashSource] = useState<RefundCashSource>(defaultCashSource);
  // The dialog stays mounted: start again from the default each time it opens
  // (the viewer may have opened or closed a shift since)
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setCashSource(defaultCashSource);
  }

  const methods = useForm<CancelOrderFormValues>({
    resolver: yupResolver(cancelOrderSchema) as Resolver<CancelOrderFormValues>,
    mode: "onChange",
    defaultValues: {
      stockReturnMode: "RESTOCK_ALL",
      reasonText: "",
      depositDecision: undefined,
      depositKeptReason: "",
    },
  });
  const depositDecision = useWatch<CancelOrderFormValues, "depositDecision">({ control: methods.control, name: "depositDecision" });
  const depositKeptReason = useWatch<CancelOrderFormValues, "depositKeptReason">({ control: methods.control, name: "depositKeptReason" });
  // Blocked without the money permission (can't finish the decision at all),
  // or with the decision unmade — "devolver" needs no extra field, "quedarse" needs its reason
  const depositBlocked =
    hasDeposit &&
    (!canProcessRefunds ||
      !depositDecision ||
      (depositDecision === "KEEP" && !depositKeptReason?.trim()));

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
        <DialogBody>

          <Form<CancelOrderFormValues>
            methods={methods}
            disabled={depositBlocked}
            formAction={async (data) => {
              return await cancelOrderAction({
                orderId,
                reasonText: data.reasonText ?? undefined,
                stockReturnMode: data.stockReturnMode as "RESTOCK_ALL" | "NONE",
                depositDecision: hasDeposit ? data.depositDecision : undefined,
                depositKeptReason: hasDeposit ? data.depositKeptReason ?? undefined : undefined,
                ...(hasDeposit && data.depositDecision === "REFUND" && showCashSource ? { cashSource } : {}),
              });
            }}
            onSuccess={() => {
              router.refresh();
              onOpenChange(false);
            }}
            contentButton={t("detail.actions.cancelConfirm")}
            footer="dialog"
            submitAction="confirm"
            submitButtonVariant="destructive"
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
            {hasDeposit && !canProcessRefunds && (
              <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <p className="text-sm text-amber-800 dark:text-amber-300">
                  {t("detail.cancel.needsRefundPermissionNotice", { amount: depositAmountText })}
                </p>
              </div>
            )}
            <div className="space-y-4 py-4">
              {hasDeposit && canProcessRefunds && (
                <>
                  <p className="text-sm text-muted-foreground">
                    {t("detail.cancel.depositAmountNotice", { amount: depositAmountText })}
                  </p>
                  <SelectField
                    name="depositDecision"
                    label={t("detail.cancel.depositChoiceLabel")}
                    isRequired
                    options={[
                      { value: "REFUND", label: t("detail.cancel.depositRefund", { amount: depositAmountText }) },
                      { value: "KEEP", label: t("detail.cancel.depositKeep") },
                    ]}
                  />
                  {depositDecision === "REFUND" && showCashSource && (
                    <RefundCashSourceField
                      orderId={orderId}
                      cashContext={cashContext}
                      value={cashSource}
                      onValueChange={setCashSource}
                      amount={localRefundableAmount}
                      source="CANCEL"
                    />
                  )}
                  {depositDecision === "KEEP" && (
                    <InputField
                      name="depositKeptReason"
                      label={t("detail.cancel.depositKeptReasonLabel")}
                      placeholder=""
                      as="textarea"
                      rows={3}
                      isRequired
                    />
                  )}
                </>
              )}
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
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

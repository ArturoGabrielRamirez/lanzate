"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

import { useStepValidation } from "@/features/global/multi-step-form/hooks";
import { usePosCheckoutContext } from "@/features/sales/components/checkout-form/pos-checkout-provider";
import { ALL_CHECKOUT_MODES } from "@/features/sales/constants/checkout-form";
import { CHECKOUT_MODE_ICONS } from "@/features/sales/constants/checkout-mode-icons.constants";
import { useSelectedStore } from "@/features/sales/hooks/use-selected-store";
import type { PosCheckoutMode } from "@/features/sales/types/order-creation.types";
import { Input } from "@/features/shadcn/components/ui/input";
import { Label } from "@/features/shadcn/components/ui/label";
import { Textarea } from "@/features/shadcn/components/ui/textarea";
import { cn } from "@/features/shadcn/utils/cn";

export function CheckoutOrderStep() {
  const t = useTranslations("store.sales.pos.checkout");
  const { values, setValues, setStepValid } = usePosCheckoutContext();
  const { selectedStore } = useSelectedStore();
  const showCustomerSection = selectedStore?.customerRequirement !== 'NONE'
  const isCustomerRequired = selectedStore?.customerRequirement === 'REQUIRED'

  const hasCustomerData = !!(values.customerName || values.customerEmail || values.customerPhone)
  const [showCustomer, setShowCustomer] = useState(hasCustomerData)

  // Step 1 validation: notes are required if notesRequirement is REQUIRED
  // Customer is required if customerRequirement is REQUIRED
  const isNotesRequired = selectedStore?.notesRequirement === 'REQUIRED'
  const isNotesFilled = values.notes.trim().length > 0
  const isCustomerFilled = hasCustomerData
  const isStepValid = (!isNotesRequired || isNotesFilled) && (!isCustomerRequired || isCustomerFilled)
  useStepValidation(isStepValid, 1, setStepValid);

  const handleModeChange = useCallback(
    (mode: PosCheckoutMode) => {
      if (mode === "QUOTE" && !values.quoteExpiresAt) {
        const days = selectedStore?.quoteDefaultExpirationDays ?? 7;
        const date = new Date();
        date.setDate(date.getDate() + days);
        setValues({
          checkoutMode: mode,
          quoteExpiresAt: date.toISOString().slice(0, 16),
        });
      } else {
        setValues({ checkoutMode: mode });
      }
    },
    [
      setValues,
      selectedStore?.quoteDefaultExpirationDays,
      values.quoteExpiresAt,
    ],
  );

  return (
    <div className="space-y-5 p-1">
      {/* Mode selector */}
      <div className="space-y-2">
        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide font-mono">
          {t("order.modeLabel")}
        </Label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_CHECKOUT_MODES.map((mode) => {
            const Icon = CHECKOUT_MODE_ICONS[mode];
            const isActive = values.checkoutMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => handleModeChange(mode)}
                className={cn(
                  "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border hover:border-muted-foreground/40 hover:bg-muted/40",
                )}
              >
                <Icon
                  className={cn(
                    "mt-0.5 h-4 w-4 shrink-0",
                    isActive ? "text-primary" : "text-muted-foreground",
                  )}
                />
                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-sm font-medium leading-tight",
                      isActive ? "text-primary" : "",
                    )}
                  >
                    {t(`modes.${mode}.label`)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground leading-snug">
                    {t(`modes.${mode}.description`)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quote expiry (QUOTE mode only) */}
      {values.checkoutMode === "QUOTE" && (
        <div className="space-y-1.5">
          <Label htmlFor="quoteExpiresAt" className="text-sm">
            {t("order.quoteExpiry")}
          </Label>
          <Input
            id="quoteExpiresAt"
            type="datetime-local"
            value={values.quoteExpiresAt}
            onChange={(e) => setValues({ quoteExpiresAt: e.target.value })}
            className="text-sm"
          />
        </div>
      )}

      {/* Customer section (collapsible) */}
      {showCustomerSection && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setShowCustomer((v) => !v)}
            className="flex w-full items-center justify-between rounded-md py-1 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
          >
            <span>{t("customer.title")}</span>
            {showCustomer ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showCustomer && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="customerName" className="text-sm">
                  {t("customer.name")}
                </Label>
                <Input
                  id="customerName"
                  placeholder={t("customer.namePlaceholder")}
                  value={values.customerName}
                  onChange={(e) => setValues({ customerName: e.target.value })}
                  className="text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="customerPhone" className="text-sm">
                  {t("customer.phone")}
                </Label>
                <Input
                  id="customerPhone"
                  type="tel"
                  placeholder={t("customer.phonePlaceholder")}
                  value={values.customerPhone}
                  onChange={(e) => setValues({ customerPhone: e.target.value })}
                  className="text-sm"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="customerEmail" className="text-sm">
                  {t("customer.email")}
                </Label>
                <Input
                  id="customerEmail"
                  type="email"
                  placeholder={t("customer.emailPlaceholder")}
                  value={values.customerEmail}
                  onChange={(e) => setValues({ customerEmail: e.target.value })}
                  className="text-sm"
                />
              </div>
            </div>
          )}
          {isCustomerRequired && !isCustomerFilled && (
            <p className="text-xs text-destructive">{t("customer.required")}</p>
          )}
        </div>
      )}

      {/* Order notes */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5">
          <Label htmlFor="orderNotes" className="text-sm">
            {t("order.notes")}
          </Label>
          {isNotesRequired && (
            <span className="text-xs text-destructive">*</span>
          )}
        </div>
        <Textarea
          id="orderNotes"
          rows={2}
          placeholder={t("order.notesPlaceholder")}
          value={values.notes}
          onChange={(e) => setValues({ notes: e.target.value })}
          className={cn("resize-none text-sm", isNotesRequired && !isNotesFilled && "border-destructive border-2")}
        />
        {isNotesRequired && !isNotesFilled && (
          <p className="text-xs text-destructive">{t("order.notesRequired")}</p>
        )}
      </div>
    </div>
  );
}

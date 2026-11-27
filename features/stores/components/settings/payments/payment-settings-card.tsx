"use client";

import {
  BookmarkCheck,
  Building2,
  Clock,
  Handshake,
  Layers,
  Settings2,
  UserCheck,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  BaseCard,
  BaseCardContent,
  BaseCardExpandable,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { ExpandToggleButton } from "@/features/global/components/button/expand-toggle-button";
import { SwitchField } from '@/features/global/components/form';
import { Item } from "@/features/global/components/item/item";
import { ACCOUNT_PAYMENT_AVAILABLE } from "@/features/sales/constants/payment-methods";
import { updateStorePaymentCheckoutSettingsAction } from "@/features/stores/actions/update-store-payment-checkout-settings.action";
import { BranchPaymentCard } from "@/features/stores/components/settings/payments/branch-payment-card";
import { usePaymentsAccordionSection } from "@/features/stores/hooks/use-payments-accordion-section";
import type { PaymentSettingsCardProps } from "@/features/stores/types/components";

export function PaymentSettingsCard({
  storeId,
  subdomain,
  checkoutSettings,
  branches,
}: PaymentSettingsCardProps) {
  const t = useTranslations("store.settings.payments.globalSettings");
  const tBranch = useTranslations("store.settings.payments.branchMethods");
  const [isPending, startTransition] = useTransition();
  const { isExpanded, toggle } = usePaymentsAccordionSection("payment");

  const [multiplePayments, setMultiplePayments] = useState(
    checkoutSettings.multiplePaymentsEnabled,
  );
  const [perBranchMethods, setPerBranchMethods] = useState(
    checkoutSettings.perBranchPaymentMethods,
  );
  const [payLater, setPayLater] = useState(checkoutSettings.payLaterEnabled);
  const [reservations, setReservations] = useState(checkoutSettings.reservationsEnabled);
  const [fiado, setFiado] = useState(checkoutSettings.fiadoEnabled);
  const [guestCheckout, setGuestCheckout] = useState(checkoutSettings.allowGuestCheckout);

  const isDirty =
    multiplePayments !== checkoutSettings.multiplePaymentsEnabled ||
    perBranchMethods !== checkoutSettings.perBranchPaymentMethods ||
    payLater !== checkoutSettings.payLaterEnabled ||
    reservations !== checkoutSettings.reservationsEnabled ||
    fiado !== checkoutSettings.fiadoEnabled ||
    guestCheckout !== checkoutSettings.allowGuestCheckout;

  function handleSave() {
    startTransition(async () => {
      const result = await updateStorePaymentCheckoutSettingsAction({
        storeId,
        multiplePaymentsEnabled: multiplePayments,
        perBranchPaymentMethods: perBranchMethods,
        payLaterEnabled: payLater,
        reservationsEnabled: reservations,
        fiadoEnabled: fiado,
        allowGuestCheckout: guestCheckout,
      });
      if (result.hasError) toast.error(t("saveError"));
      else toast.success(t("saveSuccess"));
    });
  }

  return (
    <BaseCard
      variant="default"
      rounded="md"
      grainy
      expandable
      expanded={isExpanded}
    >
      <BaseCardHeader
        title={t("title")}
        description={t("description")}
        icon={<Settings2 />}
        action={
          <div className="flex items-center gap-2">
            {isDirty && (
              <Button size="sm" onClick={handleSave} isLoading={isPending} data-settings-save>
                {t("save")}
              </Button>
            )}
            <ExpandToggleButton isExpanded={isExpanded} onToggle={toggle} className="text-muted-foreground" />
          </div>
        }
      />
      <BaseCardExpandable className="border-t border-border">
        <BaseCardContent className="flex flex-col gap-3">
          <Item
            variant="ghost"
            rounded="md"
            padding="md"
            size="sm"
            grainy
            icon={<Layers />}
            iconVariant="primary"
            label={t("multiplePayments.label")}
            description={t("multiplePayments.description")}
            suffix={
              <SwitchField hideLabel label={t("multiplePayments.label")}
                checked={multiplePayments}
                onCheckedChange={setMultiplePayments}
                disabled={isPending}
              />
            }
          />
          <Item
            variant="ghost"
            rounded="md"
            padding="md"
            size="sm"
            grainy
            icon={<Clock />}
            iconVariant="primary"
            label={t("payLater.label")}
            description={t("payLater.description")}
            suffix={
              <SwitchField hideLabel label={t("payLater.label")}
                checked={payLater}
                onCheckedChange={setPayLater}
                disabled={isPending}
              />
            }
          />
          <Item
            variant="ghost"
            rounded="md"
            padding="md"
            size="sm"
            grainy
            icon={<BookmarkCheck />}
            iconVariant="primary"
            label={t("reservations.label")}
            description={t("reservations.description")}
            suffix={
              <SwitchField hideLabel label={t("reservations.label")}
                checked={reservations}
                onCheckedChange={setReservations}
                disabled={isPending}
              />
            }
          />
          {/* Online store: buying without an account. Off, the checkout asks
              the buyer to sign in or sign up (and the server rejects guest orders) */}
          <Item
            variant="ghost"
            rounded="md"
            padding="md"
            size="sm"
            grainy
            icon={<UserCheck />}
            iconVariant="primary"
            label={t("guestCheckout.label")}
            description={guestCheckout ? t("guestCheckout.description") : t("guestCheckout.offWarning")}
            suffix={
              <SwitchField hideLabel label={t("guestCheckout.label")}
                checked={guestCheckout}
                onCheckedChange={setGuestCheckout}
                disabled={isPending}
              />
            }
          />
          {/* Hidden while cuenta corriente is paused — the saved value is kept
              and sent back untouched (see ACCOUNT_PAYMENT_AVAILABLE) */}
          {ACCOUNT_PAYMENT_AVAILABLE && (
            <Item
              variant="ghost"
              rounded="md"
              padding="md"
              size="sm"
              grainy
              icon={<Handshake />}
              iconVariant="primary"
              label={t("fiado.label")}
              description={t("fiado.description")}
              suffix={
                <SwitchField hideLabel label={t("fiado.label")}
                  checked={fiado}
                  onCheckedChange={setFiado}
                  disabled={isPending}
                />
              }
            />
          )}
          <Item
            variant="ghost"
            rounded="md"
            padding="md"
            size="sm"
            grainy
            icon={<Building2 />}
            iconVariant="primary"
            label={t("perBranchMethods.label")}
            description={t("perBranchMethods.description")}
            suffix={
              <SwitchField hideLabel label={t("perBranchMethods.label")}
                checked={perBranchMethods}
                onCheckedChange={setPerBranchMethods}
                disabled={isPending}
              />
            }
          />
        </BaseCardContent>

        {perBranchMethods && branches.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-border px-5 pb-5 pt-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{tBranch("title")}</span>
              <span className="text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
                {branches.length}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {branches.map((branch) => (
                <BranchPaymentCard
                  key={branch.id}
                  branch={branch}
                  storeId={storeId}
                  subdomain={subdomain}
                />
              ))}
            </div>
          </div>
        )}
      </BaseCardExpandable>
    </BaseCard>
  );
}

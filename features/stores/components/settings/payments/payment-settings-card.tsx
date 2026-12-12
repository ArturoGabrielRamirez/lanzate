"use client";

import {
  BookmarkCheck,
  Building2,
  Clock,
  Handshake,
  Layers,
  UserCheck,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { SwitchField } from '@/features/global/components/form';
import { Item } from "@/features/global/components/item/item";
import { SettingsSection } from "@/features/global/components/settings-section";
import { Title } from "@/features/global/components/typography/title/title";
import { ACCOUNT_PAYMENT_AVAILABLE } from "@/features/sales/constants/payment-methods";
import { updateStorePaymentCheckoutSettingsAction } from "@/features/stores/actions/update-store-payment-checkout-settings.action";
import { BranchPaymentCard } from "@/features/stores/components/settings/payments/branch-payment-card";
import { STORE_SETTINGS_ANCHORS } from "@/features/stores/constants/settings-navigation.constants";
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
    <SettingsSection id={STORE_SETTINGS_ANCHORS.PAYMENT_OPTIONS}
      tag={t("tag")}
      title={t("title")}
      description={t("description")}
      status={isDirty ? <Badge variant="warning">{t("unsaved")}</Badge> : undefined}
      footer={
        isDirty ? (
          <div className="flex justify-end p-3">
            <Button size="sm" onClick={handleSave} isLoading={isPending} data-settings-save>
              {t("save")}
            </Button>
          </div>
        ) : undefined
      }
    >
          <Item
            variant="ghost"
            rounded="none"
            padding="none"
            size="sm"
            icon={<Layers />}
            iconVariant="primary" iconSize="xs" iconRounded="control"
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
            rounded="none"
            padding="none"
            size="sm"
            icon={<Clock />}
            iconVariant="primary" iconSize="xs" iconRounded="control"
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
            rounded="none"
            padding="none"
            size="sm"
            icon={<BookmarkCheck />}
            iconVariant="primary" iconSize="xs" iconRounded="control"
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
            rounded="none"
            padding="none"
            size="sm"
            icon={<UserCheck />}
            iconVariant="primary" iconSize="xs" iconRounded="control"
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
              rounded="none"
              padding="none"
              size="sm"
              icon={<Handshake />}
              iconVariant="primary" iconSize="xs" iconRounded="control"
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
            rounded="none"
            padding="none"
            size="sm"
            icon={<Building2 />}
            iconVariant="primary" iconSize="xs" iconRounded="control"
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
        {perBranchMethods && branches.length > 0 && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Title size="xs">{tBranch("title")}</Title>
              <Badge variant="muted">{branches.length}</Badge>
            </div>
            <div className="grid grid-cols-1 gap-3">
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
    </SettingsSection>
  );
}

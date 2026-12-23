"use client";

import { Building2, Clock, Handshake, Layers } from "lucide-react";
import { useTranslations } from "next-intl";

import { Item } from "@/features/global/components/item/item";
import { SettingsSection } from "@/features/global/components/settings-section";
import { ACCOUNT_PAYMENT_AVAILABLE } from "@/features/sales/constants/payment-methods";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

const items = [
  { key: "multiplePayments", Icon: Layers },
  { key: "perBranchMethods", Icon: Building2 },
  { key: "payLater", Icon: Clock },
  // Cuenta corriente paused, same as PaymentSettingsCard
  ...(ACCOUNT_PAYMENT_AVAILABLE ? [{ key: "fiado", Icon: Handshake } as const] : []),
] as const;

export function PaymentsPaymentSettingsSkeleton() {
  const t = useTranslations("store.settings.payments.globalSettings");

  return (
    <SettingsSection tag={t("tag")} title={t("title")} description={t("description")}>
        {items.map(({ key, Icon }) => (
          <Item
            key={key}
            variant="ghost" rounded="none" padding="none" size="sm"
            icon={<Icon />} iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t(`${key}.label`)}
            description={<Skeleton className="h-3 w-48 mt-0.5" />}
            suffix={<Skeleton className="h-5 w-10" />}
          />
        ))}
    </SettingsSection>
  );
}

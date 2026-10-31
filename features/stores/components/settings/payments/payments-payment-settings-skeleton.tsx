"use client";

import { Building2, Clock, Handshake, Layers, Settings2 } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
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
    <BaseCard variant="default" rounded="md" grainy divided>
      <BaseCardHeader title={t("title")} description={t("description")} icon={<Settings2 />} />
      <BaseCardContent className="flex flex-col gap-3">
        {items.map(({ key, Icon }) => (
          <Item
            key={key}
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            icon={<Icon />} iconVariant="primary"
            label={t(`${key}.label`)}
            description={<Skeleton className="h-3 w-48 mt-0.5" />}
            suffix={<Skeleton className="h-6 w-11 rounded-full" />}
          />
        ))}
      </BaseCardContent>
    </BaseCard>
  );
}

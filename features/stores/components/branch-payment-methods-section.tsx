import { CreditCard } from "lucide-react";
import { getTranslations } from "next-intl/server";

import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";
import { Text } from "@/features/global/components/typography/text/text";
import { cn } from "@/features/shadcn/utils/cn";
import { EditBranchPaymentMethodsDialog } from "@/features/stores/components/edit-branch-payment-methods-dialog";
import { METHOD_META } from "@/features/stores/constants/branch-payment-methods.constants";
import { getBranchPaymentMethodsData } from "@/features/stores/data/get-branch-payment-methods.data";
import type { BranchPaymentMethodsSectionProps } from "@/features/stores/types/branch-payment-methods.types";

export async function BranchPaymentMethodsSection({
  branchId,
  storeId,
}: BranchPaymentMethodsSectionProps) {
  const [methods, t, tMethods] = await Promise.all([
    getBranchPaymentMethodsData(branchId),
    getTranslations("store.branches.detail.paymentMethods"),
    getTranslations("store.create.branch.steps.paymentMethods"),
  ]);

  const trigger = (
    <Button variant="outline" size="sm">
      {t("configureCta")}
    </Button>
  );

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<CreditCard className="size-4" />}
        title={t("sectionTitle")}
      />

      <BaseCardContent>
        {methods.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <Text size="sm" className="text-muted-foreground">
              {t("emptyState")}
            </Text>
            <EditBranchPaymentMethodsDialog
              branchId={branchId}
              storeId={storeId}
              trigger={<Button size="sm">{t("configureCta")}</Button>}
            />
          </div>
        ) : (
          <div className="flex flex-wrap gap-1">
            {methods.map((method) => {
              const isCustom = !!method.customKey;
              const { Icon, className } = METHOD_META[method.method];
              const name =
                method.label ??
                tMethods(`methods.${isCustom ? "OTHER" : method.method}`);
              const surcharge =
                method.surchargeValue > 0
                  ? method.surchargeType === "PERCENTAGE"
                    ? `+${method.surchargeValue}%`
                    : `+$${method.surchargeValue}`
                  : null;

              return (
                <Item
                  key={method.id}
                  size="sm"
                  padding="sm"
                  rounded="md"
                  variant="outline"
                  icon={<Icon className={cn("size-3.5 shrink-0", className)} />}
                  label={name}
                  description={surcharge ?? undefined}
                  className="grow"
                />
              );
            })}
          </div>
        )}
      </BaseCardContent>
      <BaseCardFooter align="end">
        <EditBranchPaymentMethodsDialog
          branchId={branchId}
          storeId={storeId}
          trigger={trigger}
        />
      </BaseCardFooter>
    </BaseCard>
  );
}

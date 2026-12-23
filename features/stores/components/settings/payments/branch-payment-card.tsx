"use client";

import { Store } from "lucide-react";
import { useTranslations } from "next-intl";

import { Avatar } from "@/features/global/components/avatar/avatar";
import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";
import { EditBranchPaymentMethodsDialog } from "@/features/stores/components/edit-branch-payment-methods-dialog";
import { PaymentMethodBadge } from "@/features/stores/components/payment-method-badge";
import type { BranchPaymentCardProps } from "@/features/stores/types/components";
import { Link } from "@/i18n/navigation";

export function BranchPaymentCard({
  branch,
  storeId,
  subdomain,
}: BranchPaymentCardProps) {
  const t = useTranslations("store.settings.payments.branchMethods");
  const tMethods = useTranslations("store.create.branch.steps.paymentMethods");
  const methodCount = branch.paymentMethods.length;

  return (
    <Item
      variant="ghost"
      rounded="none"
      padding="md"
      size="sm"
      icon={
        <Avatar shape="square" size="sm">
          <Store className="size-4 text-primary" />
        </Avatar>
      }
      label={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href={`/stores/${subdomain}/operations/branches/${branch.id}`}
            className="hover:underline"
          >
            {branch.name}
          </Link>
          {branch.isMain && (
            <Badge variant="primary" className="shrink-0">{t("mainBranch")}</Badge>
          )}
        </span>
      }
      description={
        methodCount === 0 ? (
          t("noMethods")
        ) : (
          <div className="flex flex-wrap gap-1">
            {branch.paymentMethods.map((method) => (
              <PaymentMethodBadge
                key={method.id}
                method={method}
                tMethods={tMethods}
              />
            ))}
          </div>
        )
      }
      suffix={
        <EditBranchPaymentMethodsDialog
          branchId={branch.id}
          storeId={storeId}
          trigger={
            <Button variant="outline" size="sm">
              {t("configure")}
            </Button>
          }
        />
      }
    />
  );
}

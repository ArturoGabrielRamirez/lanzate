import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Button } from "@/features/global/components/button/button";
import { DetailActionsCard } from "@/features/global/components/detail-actions-card";
import { BranchDeleteButton } from "@/features/stores/components/branch-delete-button";
import { BranchEditTrigger } from "@/features/stores/components/branch-edit-trigger";
import { BranchSetMainButton } from "@/features/stores/components/branch-set-main-button";
import type { BranchDetailActionsCardProps } from "@/features/stores/types/branch-detail.types";

export async function BranchDetailActionsCard({ branch, subdomain }: BranchDetailActionsCardProps) {
  const t = await getTranslations("store.branches.detail");

  return (
    <DetailActionsCard title={t("actionsTitle")}>
      <BranchEditTrigger branchId={branch.id} storeId={branch.storeId} />
      <Button
        variant="outline"
        size="sm"
        startIcon={<ExternalLink className="size-3.5" />}
        asChild
      >
        <Link href={`/stores/${subdomain}`}>{t("goToStore")}</Link>
      </Button>
      {!branch.isMain && (
        <BranchSetMainButton branchId={branch.id} storeId={branch.storeId} />
      )}
      <BranchDeleteButton
        branchId={branch.id}
        branchName={branch.name}
        storeId={branch.storeId}
        subdomain={subdomain}
      />
    </DetailActionsCard>
  );
}

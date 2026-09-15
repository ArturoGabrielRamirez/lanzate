import { ExternalLink, Zap } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { BranchDeleteButton } from "@/features/stores/components/branch-delete-button";
import { BranchEditTrigger } from "@/features/stores/components/branch-edit-trigger";
import { getStoreBranchesData } from "@/features/stores/data/get-store-branches.data";
import type { BranchDetailActionsCardProps } from "@/features/stores/types/branch-detail.types";

export async function BranchDetailActionsCard({ branch, subdomain }: BranchDetailActionsCardProps) {
  const [t, allBranches] = await Promise.all([
    getTranslations("store.branches.detail"),
    getStoreBranchesData(branch.storeId),
  ]);

  const isLastBranch = allBranches.length <= 1;
  const otherBranches = allBranches
    .filter((b) => b.id !== branch.id)
    .map((b) => ({ id: b.id, name: b.name }));

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided className="group">
      <BaseCardHeader
        icon={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            <Zap className="size-4" />
          </span>
        }
        title={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            {t("actionsTitle")}
          </span>
        }
      />
      <BaseCardContent className="flex flex-col gap-2">
        <BranchEditTrigger branchId={branch.id} storeId={branch.storeId} />
        <Button
          variant="outline"
          size="sm"
          className="justify-start"
          startIcon={<ExternalLink className="size-3.5" />}
          asChild
        >
          <Link href={`/stores/${subdomain}`}>{t("goToStore")}</Link>
        </Button>
        <BranchDeleteButton
          branchId={branch.id}
          storeId={branch.storeId}
          subdomain={subdomain}
          isMain={branch.isMain}
          isLastBranch={isLastBranch}
          otherBranches={otherBranches}
        />
      </BaseCardContent>
    </BaseCard>
  );
}

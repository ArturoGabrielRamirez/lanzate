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
import { BranchSetMainButton } from "@/features/stores/components/branch-set-main-button";
import type { BranchDetailActionsCardProps } from "@/features/stores/types/branch-detail.types";

export async function BranchDetailActionsCard({ branch, subdomain }: BranchDetailActionsCardProps) {
  const t = await getTranslations("store.branches.detail");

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
        {!branch.isMain && (
          <BranchSetMainButton branchId={branch.id} storeId={branch.storeId} />
        )}
        <BranchDeleteButton
          branchId={branch.id}
          branchName={branch.name}
          storeId={branch.storeId}
          subdomain={subdomain}
        />
      </BaseCardContent>
    </BaseCard>
  );
}

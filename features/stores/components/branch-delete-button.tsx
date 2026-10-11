"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/features/global/components/button/button";
import { DeleteBranchDialog } from "@/features/stores/components/delete-branch-dialog";
import type { BranchDeleteButtonProps } from "@/features/stores/types/branch-detail.types";

export function BranchDeleteButton({ branchId, branchName, storeId, subdomain }: BranchDeleteButtonProps) {
  const t = useTranslations("store.branches.detail");
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        startIcon={<Trash2 className="size-3.5" />}
        onClick={() => setIsOpen(true)}
      >
        {t("deleteButton")}
      </Button>

      <DeleteBranchDialog
        branchId={branchId}
        storeId={storeId}
        branchName={branchName}
        subdomain={subdomain}
        open={isOpen}
        onOpenChange={setIsOpen}
        onDeleted={() => router.push(`/stores/${subdomain}/operations/branches`)}
      />
    </>
  );
}

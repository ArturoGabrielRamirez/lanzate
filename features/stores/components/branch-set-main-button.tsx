"use client";

import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/global/components/button/button";
import { setMainBranchAction } from "@/features/stores/actions/set-main-branch.action";

interface BranchSetMainButtonProps {
  branchId: string;
  storeId: string;
}

export function BranchSetMainButton({ branchId, storeId }: BranchSetMainButtonProps) {
  const t = useTranslations("store.branches");
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await setMainBranchAction(branchId, storeId);
      if (result.hasError) {
        toast.error(result.message ?? t("setMainFailed"));
        return;
      }
      toast.success(t("setMainSuccess"));
    });
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="justify-start"
      startIcon={<Star className="size-3.5" />}
      disabled={isPending}
      onClick={handleClick}
    >
      {t("setMainAria")}
    </Button>
  );
}

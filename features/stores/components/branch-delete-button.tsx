"use client";

import { ArrowLeft, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/features/global/components/button/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/features/shadcn/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/shadcn/components/ui/tooltip";
import { deleteBranchAction } from "@/features/stores/actions/delete-branch.action";
import { transferMainAndDeleteBranchAction } from "@/features/stores/actions/transfer-main-and-delete-branch.action";
import type { BranchDeleteButtonProps } from "@/features/stores/types/branch-detail.types";

export function BranchDeleteButton({
  branchId,
  storeId,
  subdomain,
  isMain,
  isLastBranch,
  otherBranches,
}: BranchDeleteButtonProps) {
  const t = useTranslations("store.branches.detail");
  const router = useRouter();

  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [selectedNewMain, setSelectedNewMain] = useState<string>("");
  const [isPending, setIsPending] = useState(false);

  const branchesListUrl = `/stores/${subdomain}/operations/branches`;

  function handleDeleteClick() {
    if (isMain) {
      setSelectedNewMain("");
      setIsTransferOpen(true);
    } else {
      setIsConfirmOpen(true);
    }
  }

  async function handleConfirmDelete() {
    setIsPending(true);
    const result = await deleteBranchAction(branchId, storeId);
    setIsPending(false);
    if (result.hasError) {
      toast.error(result.message ?? t("confirmDeleteAction"));
      return;
    }
    setIsConfirmOpen(false);
    router.push(branchesListUrl);
  }

  async function handleTransferAndDelete() {
    if (!selectedNewMain) return;
    setIsPending(true);
    const result = await transferMainAndDeleteBranchAction(branchId, selectedNewMain, storeId);
    setIsPending(false);
    if (result.hasError) {
      toast.error(result.message ?? t("transferMainTitle"));
      return;
    }
    toast.success(t("transferMainSuccess"));
    setIsTransferOpen(false);
    router.push(branchesListUrl);
  }

  const deleteButton = (
    <Button
      variant="destructive"
      size="sm"
      startIcon={<Trash2 className="size-3.5" />}
      onClick={handleDeleteClick}
      disabled={isLastBranch || isPending}
    >
      {t("deleteButton")}
    </Button>
  );

  return (
    <>
      {isLastBranch ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0}>
              {deleteButton}
            </span>
          </TooltipTrigger>
          <TooltipContent side="top">
            {t("cannotDeleteLastTooltip")}
          </TooltipContent>
        </Tooltip>
      ) : (
        deleteButton
      )}

      {/* Regular delete confirmation dialog */}
      <Dialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen} responsive="drawer-mobile">
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t("confirmDeleteTitle")}</DialogTitle>
            <DialogDescription>{t("confirmDeleteDescription")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setIsConfirmOpen(false)}
              disabled={isPending}
              startIcon={<ArrowLeft className="size-3.5" />}
            >
              {t("confirmDeleteCancel")}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleConfirmDelete}
              isLoading={isPending}
            >
              {t("confirmDeleteAction")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transfer main + delete dialog */}
      <Dialog open={isTransferOpen} onOpenChange={setIsTransferOpen} responsive="drawer-mobile">
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t("transferMainTitle")}</DialogTitle>
            <DialogDescription>
              {t("transferMainDescription")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 px-1">
            <span className="text-xs font-medium text-muted-foreground">
              {t("transferMainSelectLabel")}
            </span>
            <Select value={selectedNewMain} onValueChange={setSelectedNewMain}>
              <SelectTrigger>
                <SelectValue placeholder={t("transferMainSelectPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {otherBranches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsTransferOpen(false)}
              disabled={isPending}
              startIcon={<ArrowLeft className="size-3.5" />}
            >
              {t("transferMainCancel")}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleTransferAndDelete}
              isLoading={isPending}
              disabled={!selectedNewMain}
            >
              {t("transferMainConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

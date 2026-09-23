"use client";

import { AlertTriangle, ArrowLeft, Loader2, ShieldAlert, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
    BaseCard,
    BaseCardContent,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Item } from "@/features/global/components/item/item";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { Input } from "@/features/shadcn/components/ui/input";
import { deleteBranchAction } from "@/features/stores/actions/delete-branch.action";
import { BRANCH_ERROR_MESSAGES } from "@/features/stores/constants";

interface DeleteBranchDialogProps {
    branchId: string;
    storeId: string;
    branchName: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function DeleteBranchDialog({
    branchId,
    storeId,
    branchName,
    open,
    onOpenChange,
}: DeleteBranchDialogProps) {
    const t = useTranslations("store.branches");
    const tGlobal = useTranslations();
    const [isPending, startTransition] = useTransition();
    const [confirmText, setConfirmText] = useState("");

    const isConfirmed = confirmText === branchName;

    const handleOpenChange = (nextOpen: boolean) => {
        onOpenChange(nextOpen);
        if (!nextOpen) setConfirmText("");
    };

    const handleConfirm = () => {
        startTransition(async () => {
            const result = await deleteBranchAction(branchId, storeId);
            if (result.hasError) {
                toast.error(
                    translateMessageKey(
                        result.message,
                        tGlobal,
                        tGlobal(BRANCH_ERROR_MESSAGES.DELETE_FAILED),
                        result.messageValues
                    )
                );
                return;
            }
            toast.success(tGlobal("success.branch.deleted"));
            handleOpenChange(false);
        });
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange} responsive="drawer-mobile">
            <DialogContent size="sm">
                <DialogHeader>
                    <DialogTitle>{t("deleteBranchDialog.title")}</DialogTitle>
                    <DialogDescription>
                        {t("deleteBranchDialog.description", { branchName })}
                    </DialogDescription>
                </DialogHeader>

                <div className="px-4 pb-2 space-y-3">
                    <Item
                        variant="warning"
                        rounded="md"
                        padding="sm"
                        icon={<AlertTriangle />}
                        iconVariant="warning"
                        description={t("deleteBranchDialog.warning")}
                    />
                    <BaseCard variant="default" padding="none" rounded="md">
                        <BaseCardContent className="px-3 py-3 space-y-2">
                            <label htmlFor="confirm-branch-name" className="text-sm font-medium">
                                {t("deleteBranchDialog.confirmLabel", { branchName })}
                            </label>
                            <Input
                                id="confirm-branch-name"
                                value={confirmText}
                                onChange={(e) => setConfirmText(e.target.value)}
                                placeholder={t("deleteBranchDialog.confirmPlaceholder")}
                                disabled={isPending}
                                autoComplete="off"
                            />
                        </BaseCardContent>
                    </BaseCard>
                    {isConfirmed && (
                        <Item
                            animate
                            variant="destructive"
                            rounded="md"
                            padding="sm"
                            icon={<ShieldAlert />}
                            iconVariant="destructive"
                            description={t("deleteBranchDialog.dangerConfirm", { branchName })}
                        />
                    )}
                </div>

                <DialogFooter className="px-4 pb-4 gap-2">
                    <Button
                        variant="destructive"
                        onClick={() => handleOpenChange(false)}
                        disabled={isPending}
                        startIcon={<ArrowLeft className="size-4" />}
                    >
                        {t("deleteBranchDialog.cancel")}
                    </Button>
                    <Button
                        variant="destructive"
                        onClick={handleConfirm}
                        disabled={isPending || !isConfirmed}
                    >
                        {isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <Trash2 className="h-4 w-4" />
                        )}
                        {t("deleteBranchDialog.confirm")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/global/components/button/button";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/features/global/components/dialog/dialog";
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
            onOpenChange(false);
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent size="sm">
                <DialogHeader>
                    <DialogTitle>{t("deleteBranchDialog.title")}</DialogTitle>
                    <DialogDescription>
                        {t("deleteBranchDialog.description", { branchName })}
                    </DialogDescription>
                </DialogHeader>

                <p className="text-sm text-muted-foreground px-6">
                    {t("deleteBranchDialog.warning")}
                </p>

                <DialogFooter className="px-6 pb-6 gap-2">
                    <Button
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={isPending}
                    >
                        {t("deleteBranchDialog.cancel")}
                    </Button>
                    <Button
                        variant="destructive"
                        onClick={handleConfirm}
                        disabled={isPending}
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

"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import { EditBranchForm } from "@/features/stores/components/edit-branch-form";
import type { BranchEditTriggerProps } from "@/features/stores/types/edit-branch-form.types";

/**
 * BranchEditTrigger
 *
 * Client component island for the edit branch action in the server-rendered
 * BranchDetailActionsCard. Renders EditBranchForm with a button trigger.
 */
export function BranchEditTrigger({ branchId, storeId }: BranchEditTriggerProps) {
    const t = useTranslations("store.branches");

    return (
        <EditBranchForm
            branchId={branchId}
            storeId={storeId}
            trigger={
                <Button
                    size="sm"
                    variant="outline"
                    aria-label={t("editAria")}
                >
                    <Pencil className="size-3.5" />
                    {t("editAria")}
                </Button>
            }
        />
    );
}

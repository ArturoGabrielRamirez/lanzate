"use client";

import { useTranslations } from "next-intl";

import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";

/**
 * CreateBranchDialogHeader
 *
 * Displays the step-specific title and subtitle for the create branch dialog.
 * Mirrors EditBranchDialogHeader — reads current step from CreateBranchContext.
 */
export function CreateBranchDialogHeader() {
    const { step } = useCreateBranchContext();
    const tDialog = useTranslations("store.create.branch.dialog");

    const stepKey = String(step) as "1" | "2" | "3" | "4" | "5" | "6";

    const configs: Record<string, { title: string; subtitle: string }> = {
        "1": { title: tDialog("title.1"), subtitle: tDialog("subtitle.1") },
        "2": { title: tDialog("title.2"), subtitle: tDialog("subtitle.2") },
        "3": { title: tDialog("title.3"), subtitle: tDialog("subtitle.3") },
        "4": { title: tDialog("title.4"), subtitle: tDialog("subtitle.4") },
        "5": { title: tDialog("title.5"), subtitle: tDialog("subtitle.5") },
        "6": { title: tDialog("title.6"), subtitle: tDialog("subtitle.6") },
    };

    const config = configs[stepKey];

    return (
        <DialogHeader className="px-3 pt-6 pb-2 text-left">
            <DialogTitle>{config?.title}</DialogTitle>
            <DialogDescription>{config?.subtitle}</DialogDescription>
        </DialogHeader>
    );
}

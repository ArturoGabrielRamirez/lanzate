"use client";

import { CircleHelp } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import {
    Dialog,
    DialogBody,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { ConceptExplainer } from "@/features/onboarding/guides/components/concept-explainer";

/**
 * The "?" of the main branch note in step 1 of "Create store": it opens the store / branch / cash
 * register diagram in a dialog on top of the form's dialog (nested). Esc and a click outside close
 * only this one; the form's dialog and its step stay as they were.
 */
export function StoreBranchHelpDialog() {
    const tBranch = useTranslations("onboarding.guides.storeBranch");
    const tModel = useTranslations("onboarding.guides.storeModel");
    const tDialog = useTranslations("onboarding.guides.dialog");

    return (
        <Dialog responsive="drawer-mobile" nested>
            <DialogTrigger asChild>
                <Button type="button" variant="ghost" size="icon-xs" aria-label={tBranch("helpLabel")}>
                    <CircleHelp />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader className="max-sm:mb-4">
                    <DialogTitle>{tBranch("helpLabel")}</DialogTitle>
                    <DialogDescription>{tModel("intro")}</DialogDescription>
                </DialogHeader>
                <DialogBody>
                    <ConceptExplainer variant="storeBranch" />
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="ghost">{tDialog("close")}</Button>
                        </DialogClose>
                    </DialogFooter>
                </DialogBody>
            </DialogContent>
        </Dialog>
    );
}

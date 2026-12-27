"use client";

import { useCallback, useContext, useEffect, useRef, useState } from "react";

import {
    Dialog,
    DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { useDiscardUnsavedMediaOnClose } from "@/features/global/hooks/media/use-discard-unsaved-media-on-close";
import type { MediaItem } from "@/features/global/types/media.types";
import { getUploadedStorageUrls } from "@/features/global/utils/media/get-uploaded-storage-urls";
import { OnboardingUserContext } from "@/features/onboarding/contexts/onboarding-user-context";
import { GUIDE_IDS } from "@/features/onboarding/guides/constants/guide-ids.constants";
import { useFirstTimeGuide } from "@/features/onboarding/guides/hooks/use-first-time-guide";
import { CreateStoreFormContent } from "@/features/stores/components/create-store-form/create-store-form-content";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";
import { StoreModelDialog } from "@/features/stores/components/guides/store-model-dialog";
import type { CreateStoreFormDialogProps } from "@/features/stores/types/components";

export type { CreateStoreFormDialogProps };

/**
 * CreateStoreFormDialog - Dialog wrapper for the store creation form
 */
export function CreateStoreFormDialog({
    trigger,
}: CreateStoreFormDialogProps) {
    const { isOpen, openDialog, closeDialog, values, setValues } = useCreateStoreContext();

    // The logo and the banner are uploaded as soon as they are chosen, into a folder named after an
    // id made before the store exists. If the dialog is closed without creating the store they are
    // deleted, and the draft forgets them (it is kept for when the dialog reopens)
    const mediaRef = useRef<{ logo: MediaItem[]; banner: MediaItem[] }>(values.media);
    useEffect(() => {
        mediaRef.current = values.media;
    }, [values.media]);
    const { markSaved } = useDiscardUnsavedMediaOnClose({
        isOpen,
        getUnsavedFiles: () => [
            ...getUploadedStorageUrls(mediaRef.current.logo).map((url) => ({ url, uploadType: "store-logo" as const })),
            ...getUploadedStorageUrls(mediaRef.current.banner).map((url) => ({ url, uploadType: "store-banner" as const })),
        ],
        onDiscarded: () => setValues({ media: { logo: [], banner: [] } }),
    });

    // First own store, first time: the store / branch / cash register guide shows BEFORE this dialog.
    // It opens from the user's own click on the trigger, so it does not go through the guide manager.
    // `guideOpen` is local because the flag is written as soon as it closes, and `shouldShow` would
    // drop the dialog before its exit animation.
    const { hasOwnStore } = useContext(OnboardingUserContext);
    const storeModelGuide = useFirstTimeGuide({
        guideId: GUIDE_IDS.storeModelDialog,
        eligible: !hasOwnStore,
    });
    const [guideOpen, setGuideOpen] = useState(false);
    // Never on top of a form the user already started (the draft survives closing the dialog)
    const hasDraft = values.basicInfo.name.trim() !== "";

    const handleOpenChange = useCallback(
        (open: boolean) => {
            if (open) {
                if (storeModelGuide.shouldShow && !hasDraft) {
                    setGuideOpen(true);
                    return;
                }
                openDialog();
            } else {
                closeDialog();
            }
        },
        [openDialog, closeDialog, storeModelGuide.shouldShow, hasDraft]
    );

    // Every way of closing the guide (Esc, X, outside click, "Ahora no", the main button) writes the flag
    const dismissGuide = storeModelGuide.dismiss;
    const handleGuideDismiss = useCallback(() => {
        setGuideOpen(false);
        dismissGuide();
    }, [dismissGuide]);

    return (
        <>
            {!hasOwnStore && (
                <StoreModelDialog open={guideOpen} onDismiss={handleGuideDismiss} onStart={openDialog} />
            )}
            <Dialog open={isOpen} onOpenChange={handleOpenChange} responsive="drawer-mobile">
                {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
                <CreateStoreFormContent onCreated={markSaved} />
            </Dialog>
        </>
    );
}

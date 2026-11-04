"use client";

import { useEffect, useRef } from "react";

import {
    Dialog,
    DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { useDiscardUnsavedMediaOnClose } from "@/features/global/hooks/media/use-discard-unsaved-media-on-close";
import type { MediaItem } from "@/features/global/types/media.types";
import { getUploadedStorageUrls } from "@/features/global/utils/media/get-uploaded-storage-urls";
import { CreateStoreFormContent } from "@/features/stores/components/create-store-form/create-store-form-content";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";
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

    return (
        <Dialog open={isOpen} onOpenChange={(open) => (open ? openDialog() : closeDialog())} responsive="drawer-mobile">
            {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
            <CreateStoreFormContent onCreated={markSaved} />
        </Dialog>
    );
}

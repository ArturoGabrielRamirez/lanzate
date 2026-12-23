"use client";

import { useTranslations } from "next-intl";
import { cloneElement, isValidElement, useState } from "react";
import { toast } from "sonner";

import { CameraDialog } from "@/features/global/components/media/camera/camera-dialog";
import { ImageEditorDialog } from "@/features/global/components/media/editor/image-editor-dialog";
import { fetchAsFile } from "@/features/global/utils/media/fetch-as-file";
import { useOfflineWriteGuard } from "@/features/offline/hooks/use-offline-write-guard";
import { StoreMediaPickerDialog } from "@/features/stores/components/store-media-picker-dialog";
import { useStoreMediaSlot } from "@/features/stores/hooks/use-store-media-slot";
import type { EditStoreImagesButtonProps, StoreMediaPickerMethod } from "@/features/stores/types";

export function EditStoreImagesButton({
    storeId,
    mediaType,
    currentImageUrl,
    trigger,
}: EditStoreImagesButtonProps) {
    const tMedia = useTranslations("store.media");
    // Uploading an image writes on the server: the trigger is disabled without a connection (offline stage 6).
    const writeGuard = useOfflineWriteGuard();
    const [pickerOpen, setPickerOpen] = useState(false);
    const [pendingEditFile, setPendingEditFile] = useState<File | null>(null);

    const slot = useStoreMediaSlot({
        storeId,
        mediaType,
        currentImageUrl,
        onSaved: () => toast.success(mediaType === "logo" ? tMedia("logoUpdated") : tMedia("coverUpdated")),
    });

    const handlePendingEditComplete = (editedFile: File) => {
        setPendingEditFile(null);
        // Already edited (cropped, maybe without background): it has no frame of its own
        slot.uploadFile(editedFile);
    };

    const handlePickerMethod = async (method: StoreMediaPickerMethod) => {
        if (method === "upload") {
            slot.openFilePicker();
        } else if (method === "camera") {
            slot.manager.openCamera();
        } else if (method === "edit" && currentImageUrl) {
            try {
                setPendingEditFile(await fetchAsFile(currentImageUrl, mediaType === "logo" ? "logo.jpg" : "cover.jpg"));
            } catch {
                toast.error(tMedia("updateError"));
            }
        }
    };

    return (
        <>
            <span onClick={() => !writeGuard.isOffline && setPickerOpen(true)} className="contents">
                {writeGuard.isOffline && isValidElement<{ disabled?: boolean; tooltip?: string }>(trigger)
                    ? cloneElement(trigger, { disabled: true, tooltip: writeGuard.tooltip })
                    : trigger}
            </span>

            <input {...slot.fileInputProps} />

            <StoreMediaPickerDialog
                open={pickerOpen}
                onOpenChange={setPickerOpen}
                mediaType={mediaType}
                currentImageUrl={currentImageUrl}
                onMethodSelect={handlePickerMethod}
            />

            <CameraDialog {...slot.cameraDialogProps} />

            {/* A file that was just chosen is framed here before anything is uploaded */}
            {slot.previewDialogProps && <ImageEditorDialog {...slot.previewDialogProps} />}

            {pendingEditFile && (
                <ImageEditorDialog
                    open={!!pendingEditFile}
                    onOpenChange={(open) => !open && setPendingEditFile(null)}
                    imageFile={pendingEditFile}
                    onEditComplete={handlePendingEditComplete}
                    aspectRatio={slot.config.aspectRatio}
                    enableCrop
                    enableBackgroundRemoval={mediaType === "logo"}
                />
            )}
        </>
    );
}

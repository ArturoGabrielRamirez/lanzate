"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { CameraDialog } from "@/features/global/components/media/camera/camera-dialog";
import { ImageEditorDialog } from "@/features/global/components/media/editor/image-editor-dialog";
import { useMediaManager } from "@/features/global/hooks/media/use-media-manager";
import { MEDIA_CONFIGS } from "@/features/global/types/media.types";
import { fetchAsFile } from "@/features/global/utils/media/fetch-as-file";
import { updateStoreMediaAction } from "@/features/stores/actions/update-store-media.action";
import { StoreMediaPickerDialog } from "@/features/stores/components/store-media-picker-dialog";
import type { EditStoreImagesButtonProps, StoreMediaPickerMethod } from "@/features/stores/types";
import { deleteReplacedStoreImage } from "@/features/stores/utils/delete-replaced-store-image";

const LOGO_CONFIG = MEDIA_CONFIGS["store-logo"];
const BANNER_CONFIG = MEDIA_CONFIGS["store-banner"];

export function EditStoreImagesButton({
    storeId,
    mediaType,
    currentImageUrl,
    trigger,
}: EditStoreImagesButtonProps) {
    const tMedia = useTranslations("store.media");
    const [, startTransition] = useTransition();
    const [pickerOpen, setPickerOpen] = useState(false);
    const [pendingEditFile, setPendingEditFile] = useState<File | null>(null);

    const config = mediaType === "logo" ? LOGO_CONFIG : BANNER_CONFIG;
    const fileInputRef = useRef<HTMLInputElement>(null);

    const manager = useMediaManager({
        mediaConfig: config,
        entityId: storeId,
        maxItems: 1,
        enableCamera: false,
        enableEditor: true,
        initialItems: [],
    });

    const handleEditorComplete = (editedFile: File) => {
        manager.setEditorOpen(false);
        if (manager.editorTarget) manager.replaceItem(manager.editorTarget.id, editedFile);
        else manager.addFiles([editedFile]);
    };

    const handlePendingEditComplete = (editedFile: File) => {
        setPendingEditFile(null);
        manager.addFiles([editedFile]);
    };

    const handlePickerMethod = async (method: StoreMediaPickerMethod) => {
        if (method === "upload") {
            fileInputRef.current?.click();
        } else if (method === "camera") {
            manager.openCamera();
        } else if (method === "edit" && currentImageUrl) {
            try {
                const filename = mediaType === "logo" ? "logo.jpg" : "cover.jpg";
                const file = await fetchAsFile(currentImageUrl, filename);
                setPendingEditFile(file);
            } catch {
                toast.error(tMedia("updateError"));
            }
        }
    };

    // Watch for uploaded items and persist via action
    const uploaded = manager.items.find((i) => i.status === "uploaded");
    useEffect(() => {
        if (!uploaded?.url) return;
        startTransition(async () => {
            const input =
                mediaType === "logo"
                    ? { logoUrl: uploaded.url }
                    : { coverImage: uploaded.url };
            const result = await updateStoreMediaAction(storeId, input);
            if (result.hasError) {
                toast.error(tMedia("updateError"));
            } else {
                toast.success(mediaType === "logo" ? tMedia("logoUpdated") : tMedia("coverUpdated"));
                // The new file is the store's now: out of the list without deleting it, and the old one goes
                manager.discardItem(uploaded.id);
                void deleteReplacedStoreImage(currentImageUrl, uploaded.url, config.uploadType as "store-logo" | "store-banner");
            }
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [uploaded?.url]);

    return (
        <>
            <span onClick={() => setPickerOpen(true)} className="contents">
                {trigger}
            </span>

            <input
                ref={fileInputRef}
                type="file"
                accept={config.accept.join(",")}
                className="sr-only"
                aria-hidden="true"
                tabIndex={-1}
                onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    if (files.length > 0) manager.addFiles(files);
                    e.target.value = "";
                }}
            />

            <StoreMediaPickerDialog
                open={pickerOpen}
                onOpenChange={setPickerOpen}
                mediaType={mediaType}
                currentImageUrl={currentImageUrl}
                onMethodSelect={handlePickerMethod}
            />

            <CameraDialog
                open={manager.cameraOpen}
                onOpenChange={manager.setCameraOpen}
                onCapture={(file) => manager.addFiles([file])}
                maxWidth={config.maxWidth}
                maxHeight={config.maxHeight}
                quality={config.quality}
            />

            {manager.editorTarget?.file && (
                <ImageEditorDialog
                    open={manager.editorOpen}
                    onOpenChange={manager.setEditorOpen}
                    imageFile={manager.editorTarget.file}
                    onEditComplete={handleEditorComplete}
                    aspectRatio={config.aspectRatio}
                    enableCrop
                    enableBackgroundRemoval={mediaType === "logo"}
                />
            )}

            {pendingEditFile && (
                <ImageEditorDialog
                    open={!!pendingEditFile}
                    onOpenChange={(open) => !open && setPendingEditFile(null)}
                    imageFile={pendingEditFile}
                    onEditComplete={handlePendingEditComplete}
                    aspectRatio={config.aspectRatio}
                    enableCrop
                    enableBackgroundRemoval={mediaType === "logo"}
                />
            )}
        </>
    );
}

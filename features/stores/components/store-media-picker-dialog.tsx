"use client";

import { Camera, FolderOpen, Pencil, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import { ActionButton } from "@/features/global/components/button/action-button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import {
    DialogBody,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Dialog } from "@/features/global/components/dialog/dialog";
import { Item } from "@/features/global/components/item/item";
import type { StoreMediaPickerDialogProps, StoreMediaPickerMethod } from "@/features/stores/types";

export function StoreMediaPickerDialog({
    open,
    onOpenChange,
    mediaType,
    currentImageUrl,
    onMethodSelect,
}: StoreMediaPickerDialogProps) {
    const t = useTranslations("store.mediaPicker");
    const [selected, setSelected] = useState<StoreMediaPickerMethod>("upload");

    const titleKey = mediaType === "logo" ? "titleLogo" : "titleCover";

    const handleContinue = () => {
        onMethodSelect(selected);
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{t(titleKey)}</DialogTitle>
                    <DialogDescription>{t("description")}</DialogDescription>
                </DialogHeader>

                <DialogBody>
                <div className="py-2 flex flex-col gap-3">
                    <Item
                        rounded="none"
                        iconRounded="none"
                        hoverCorners
                        layout="horizontal"
                        size="sm"
                        padding="sm"
                        icon={<FolderOpen className="size-5" />}
                        iconVariant="primary"
                        label={t("uploadLabel")}
                        description={t("uploadDescription")}
                        interactive
                        hover="primary"
                        selected={selected === "upload"}
                        onClick={() => setSelected("upload")}
                    />
                    <Item
                        rounded="none"
                        iconRounded="none"
                        hoverCorners
                        layout="horizontal"
                        size="sm"
                        padding="sm"
                        icon={<Camera className="size-5" />}
                        iconVariant="primary"
                        label={t("cameraLabel")}
                        description={t("cameraDescription")}
                        interactive
                        hover="primary"
                        selected={selected === "camera"}
                        onClick={() => setSelected("camera")}
                    />
                    {currentImageUrl && (
                        <Item
                            rounded="none"
                            iconRounded="none"
                            hoverCorners
                            layout="horizontal"
                            size="sm"
                            padding="sm"
                            icon={<Pencil className="size-5" />}
                            iconVariant="primary"
                            label={t("editLabel")}
                            description={t("editDescription")}
                            interactive
                            hover="primary"
                            selected={selected === "edit"}
                            onClick={() => setSelected("edit")}
                        />
                    )}
                    <Item
                        rounded="none"
                        iconRounded="none"
                        layout="horizontal"
                        size="sm"
                        padding="sm"
                        icon={<Sparkles className="size-5" />}
                        iconVariant="muted"
                        label={t("aiLabel")}
                        description={t("aiDescription")}
                        suffix={<Badge variant="outline" size="sm">{t("aiComingSoon")}</Badge>}
                    />
                </div>
                </DialogBody>

                <DialogFooter>
                    <CancelButton onClick={() => onOpenChange(false)} label={t("cancel")} data-footer-align="start" />
                    <ActionButton action="next" label={t("continue")} onClick={handleContinue} />
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

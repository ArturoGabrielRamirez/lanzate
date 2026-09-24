"use client";

import { ArrowLeft, Camera, FolderOpen, Pencil, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import {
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

                <div className="px-1 py-2 flex flex-col gap-3">
                    <Item
                        layout="horizontal"
                        size="md"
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
                        layout="horizontal"
                        size="md"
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
                            layout="horizontal"
                            size="md"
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
                        layout="horizontal"
                        size="md"
                        icon={<Sparkles className="size-5" />}
                        iconVariant="muted"
                        label={t("aiLabel")}
                        description={t("aiDescription")}
                        suffix={<Badge variant="outline" size="sm">{t("aiComingSoon")}</Badge>}
                    />
                </div>

                <DialogFooter className="flex flex-row justify-between">
                    <Button
                        variant="destructive"
                        onClick={() => onOpenChange(false)}
                        startIcon={<ArrowLeft className="size-4" />}
                    >
                        {t("cancel")}
                    </Button>
                    <Button onClick={handleContinue}>
                        {t("continue")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

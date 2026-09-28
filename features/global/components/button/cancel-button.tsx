"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import type { CancelButtonProps } from "@/features/global/types/cancel-button.types";

export function CancelButton({
    label,
    children,
    iconOnly = false,
    variant = "destructive",
    size,
    tooltip,
    "aria-label": ariaLabel,
    ...rest
}: CancelButtonProps) {
    const t = useTranslations("global.actions");
    const resolvedLabel = label ?? children ?? t("cancel");
    const accessibleLabel = typeof resolvedLabel === "string" ? resolvedLabel : t("cancel");

    if (iconOnly) {
        return (
            <Button
                variant={variant}
                size={size ?? "icon-sm"}
                aria-label={ariaLabel ?? accessibleLabel}
                tooltip={tooltip ?? accessibleLabel}
                {...rest}
            >
                <X className="size-4" />
            </Button>
        );
    }

    return (
        <Button
            variant={variant}
            size={size}
            startIcon={<X className="size-4" />}
            tooltip={tooltip}
            aria-label={ariaLabel}
            {...rest}
        >
            {resolvedLabel}
        </Button>
    );
}

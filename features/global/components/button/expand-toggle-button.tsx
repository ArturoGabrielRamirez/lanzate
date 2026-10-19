"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import type { ExpandToggleButtonProps } from "@/features/global/types/expand-toggle-button.types";
import { cn } from "@/features/shadcn/utils/cn";

export function ExpandToggleButton({
    isExpanded,
    onToggle,
    variant = "ghost",
    size = "icon-sm",
    "aria-label": ariaLabel,
    ...rest
}: ExpandToggleButtonProps) {
    const t = useTranslations("global.actions");

    return (
        <Button
            type="button"
            variant={variant}
            size={size}
            onClick={onToggle}
            aria-expanded={isExpanded}
            aria-label={ariaLabel ?? (isExpanded ? t("collapse") : t("expand"))}
            {...rest}
        >
            <ChevronDown className={cn("size-4 transition-transform duration-300", isExpanded && "rotate-180")} />
        </Button>
    );
}

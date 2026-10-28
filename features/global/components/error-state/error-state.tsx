"use client"

import { AlertTriangle } from "lucide-react"
import { useTranslations } from "next-intl"
import { useTransition } from "react"

import { Button } from "@/features/global/components/button/button"
import { Item } from "@/features/global/components/item/item"
import {
    itemDescriptionVariants,
    itemIconContainerVariants,
    itemLabelVariants,
} from "@/features/global/components/item/item-variants"
import type { ErrorStateProps } from "@/features/global/types/error-state.types"
import { cn } from "@/features/shadcn/utils/cn"
import { useRouter } from "@/i18n/navigation"

function ErrorState({
    title,
    description,
    showRetry = true,
    onRetry,
    size = "default",
    className,
}: ErrorStateProps) {
    const t = useTranslations("global.errorState")
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const itemSize = size === "compact" ? "md" : "lg"

    const handleRetry = () => {
        if (onRetry) {
            onRetry()
            return
        }
        startTransition(() => router.refresh())
    }

    return (
        <Item
            data-slot="error-state"
            role="alert"
            variant="default"
            layout="vertical"
            size={itemSize}
            className={cn(
                "flex flex-col justify-center gap-2 border-destructive/50 bg-destructive/10",
                size === "default" && "grow",
                className,
            )}
        >
            <div className={itemIconContainerVariants({ size: itemSize, iconVariant: "destructive", rounded: "md" })}>
                <AlertTriangle className="h-4 w-4" />
            </div>
            <div className="flex w-full min-w-0 flex-col items-center gap-3">
                <div className="flex flex-col items-center">
                    <span className={cn(itemLabelVariants({ size: itemSize }), "w-full overflow-visible whitespace-normal text-center leading-snug text-balance")}>
                        {title ?? t("title")}
                    </span>
                    {description && (
                        <span className={cn(itemDescriptionVariants({ size: itemSize }), "mt-0.5")}>
                            {description}
                        </span>
                    )}
                </div>
                {showRetry && (
                    <Button variant="outline" size="sm" onClick={handleRetry} disabled={isPending}>
                        {t("retry")}
                    </Button>
                )}
            </div>
        </Item>
    )
}

export { ErrorState }

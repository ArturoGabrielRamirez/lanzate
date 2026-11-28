import { Item } from "@/features/global/components/item/item"
import {
    itemDescriptionVariants,
    itemIconContainerVariants,
    itemLabelVariants,
} from "@/features/global/components/item/item-variants"
import type { EmptyStateProps } from "@/features/global/types/empty-state.types"
import { cn } from "@/features/shadcn/utils/cn"

function EmptyState({
    icon,
    title,
    description,
    action,
    iconVariant = "primary",
    size = "default",
    rounded,
    className,
}: EmptyStateProps) {
    const itemSize = size === "compact" ? "md" : "lg"

    return (
        <Item
            data-slot="empty-state"
            variant="default"
            layout="vertical"
            rounded={rounded}
            size={itemSize}
            className={cn(
                "flex flex-col justify-center gap-2 border-dashed",
                size === "default" && "grow",
                className,
            )}
        >
            <div className={itemIconContainerVariants({ size: itemSize, iconVariant, rounded: rounded ?? "md" })}>
                {icon}
            </div>
            <div className="flex w-full min-w-0 flex-col items-center gap-3">
                <div className="flex flex-col items-center">
                    <span className={cn(itemLabelVariants({ size: itemSize }), "w-full overflow-visible whitespace-normal text-center leading-snug text-balance")}>
                        {title}
                    </span>
                    {description && (
                        <span className={cn(itemDescriptionVariants({ size: itemSize }), "mt-0.5")}>
                            {description}
                        </span>
                    )}
                </div>
                {action}
            </div>
        </Item>
    )
}

export { EmptyState }

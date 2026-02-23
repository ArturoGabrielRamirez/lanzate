import { ClockFading } from "lucide-react"

import { Item } from "@/features/global/components/item/item"

interface StoreComingSoonProps {
    title: string
    description?: string
}

export function StoreComingSoon({
    title,
    description = "Próximamente",
}: StoreComingSoonProps) {
    return (
        <Item
            className="flex flex-col gap-2 border-dashed opacity-50 hover:opacity-100 transition-all"
            variant="default"
            layout="vertical"
            icon={<ClockFading className="h-4 w-4" />}
            label={title}
            description={description}
            iconVariant="primary"
            size={"lg"}
        />
    )
}
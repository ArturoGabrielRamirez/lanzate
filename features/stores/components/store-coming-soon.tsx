"use client"

import { ClockFading } from "lucide-react"
import { useTranslations } from "next-intl"

import { Item } from "@/features/global/components/item/item"
import type { StoreComingSoonProps } from "@/features/stores/types"

export function StoreComingSoon({
    title,
    description,
}: StoreComingSoonProps) {
    const t = useTranslations('store.comingSoon');
    const resolvedDesc = description ?? t('default');
    return (
        <Item
            className="flex flex-col gap-2 border-dashed opacity-50 hover:opacity-100 transition-all grow justify-center"
            variant="default"
            rounded="control"
            iconRounded="control"
            layout="vertical"
            icon={<ClockFading className="h-4 w-4" />}
            label={title}
            description={resolvedDesc}
            iconVariant="primary"
            size={"lg"}
        />
    )
}
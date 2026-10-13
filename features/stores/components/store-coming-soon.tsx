"use client"

import { ClockFading } from "lucide-react"
import { useTranslations } from "next-intl"

import { Item } from "@/features/global/components/item/item"

interface StoreComingSoonProps {
    title: string
    description?: string
}

export function StoreComingSoon({
    title,
    description,
}: StoreComingSoonProps) {
    const t = useTranslations('store.comingSoon');
    const resolvedDesc = description ?? t('default');
    return (
        <Item
            className="flex flex-col gap-2 border-dashed opacity-50 hover:opacity-100 transition-all grow justify-center mt-4"
            variant="default"
            layout="vertical"
            icon={<ClockFading className="h-4 w-4" />}
            label={title}
            description={resolvedDesc}
            iconVariant="primary"
            size={"lg"}
        />
    )
}
"use client";

import { Palette, Plus } from "lucide-react";

import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";
import type { EmptyThemesStateProps } from "@/features/stores/types/store-theme.types";

export function StoreThemeEmptyState({ onCreate }: EmptyThemesStateProps) {
    return (
        <Item
            layout="vertical"
            variant="ghost"
            padding="md"
            rounded="md"
            icon={<Palette />}
            iconVariant="muted"
            label="Sin temas configurados"
            description="Creá tu primer tema para personalizar el aspecto del storefront"
            suffix={
                <Button size="sm" variant="outline" onClick={onCreate}>
                    <Plus className="size-3.5" />
                    Crear primer tema
                </Button>
            }
            className="border border-dashed border-border"
        />
    );
}

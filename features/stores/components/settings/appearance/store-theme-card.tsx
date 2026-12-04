"use client";

import { Copy, Palette, Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { IndustrialCard } from "@/features/global/components/industrial-card";
import { Title } from "@/features/global/components/typography/title/title";
import type { ThemeCardProps } from "@/features/stores/types/store-theme.types";

export function StoreThemeCard({
    theme,
    isActivating,
    isDeleting,
    onEdit,
    onActivate,
    onDuplicate,
    onDelete,
}: ThemeCardProps) {
    const t = useTranslations('store.appearance.themeCard');
    const swatches = [
        { color: theme.primaryColor, label: t('primaryColor') },
        { color: theme.backgroundColor, label: t('bgColor') },
        { color: theme.textColor, label: t('textColor') },
    ];

    return (
        <IndustrialCard
            hover
            tag={theme.fontFamily + ' · ' + theme.borderRadius}
            rev={theme.isActive ? <Badge variant="success">{t('active')}</Badge> : undefined}
        >
            <div className="flex flex-col gap-3 p-3">
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                        {swatches.map(({ color, label }) => (
                            <div
                                key={label}
                                className="size-4 border border-border"
                                style={{ backgroundColor: color }}
                                title={label}
                            />
                        ))}
                    </div>
                    <Title size="xs">{theme.name}</Title>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                    {!theme.isActive && (
                        <Button
                            size="xs"
                            isLoading={isActivating}
                            startIcon={<Palette />}
                            disabled={isActivating}
                            onClick={() => onActivate(theme)}
                        >
                            {t('activate')}
                        </Button>
                    )}
                    <Button size="xs" variant="outline" startIcon={<Pencil />} onClick={() => onEdit(theme)}>
                        {t('edit')}
                    </Button>
                    <Button size="xs" variant="outline" startIcon={<Copy />} onClick={() => onDuplicate(theme)}>
                        {t('duplicate')}
                    </Button>
                    <Button
                        size="xs"
                        variant="destructive"
                        startIcon={<Trash2 />}
                        isLoading={isDeleting}
                        disabled={isDeleting}
                        onClick={() => onDelete(theme)}
                    >
                        {t('delete')}
                    </Button>
                </div>
            </div>
        </IndustrialCard>
    );
}

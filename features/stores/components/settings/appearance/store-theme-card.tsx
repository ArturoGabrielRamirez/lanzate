"use client";

import { Check, Copy, Palette, Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { BaseCard, BaseCardContent, BaseCardHeader } from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Spinner } from "@/features/global/components/spinner/spinner";
import { cn } from "@/features/shadcn/utils/cn";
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
    return (
        <BaseCard
            size="sm"
            padding="none"
            rounded="md"
            className={cn(
                theme.isActive && "border-primary/50 bg-primary/5"
            )}
        >
            <BaseCardHeader
                icon={
                    <div className="flex items-center gap-1">
                        <div
                            className="size-4 rounded-full border border-border/50 shadow-sm"
                            style={{ backgroundColor: theme.primaryColor }}
                            title={t('primaryColor')}
                        />
                        <div
                            className="size-4 rounded-full border border-border/50 shadow-sm"
                            style={{ backgroundColor: theme.backgroundColor }}
                            title={t('bgColor')}
                        />
                        <div
                            className="size-4 rounded-full border border-border/50 shadow-sm"
                            style={{ backgroundColor: theme.textColor }}
                            title={t('textColor')}
                        />
                    </div>
                }
                title={theme.name}
                description={`${theme.fontFamily} · ${theme.borderRadius}`}
                action={
                    theme.isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                            <Check className="size-3" />
                            {t('active')}
                        </span>
                    ) : undefined
                }
            />
            <BaseCardContent className="flex flex-wrap items-center gap-1 px-3 pb-3">
                {!theme.isActive && (
                    <Button
                        size="sm"
                        variant="default"
                        className="h-7 text-xs px-2 gap-1"
                        disabled={isActivating}
                        onClick={() => onActivate(theme)}
                    >
                        {isActivating ? (
                            <Spinner size="xs" />
                        ) : (
                            <Palette className="size-3" />
                        )}
                        {t('activate')}
                    </Button>
                )}
                <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs px-2 gap-1"
                    onClick={() => onEdit(theme)}
                >
                    <Pencil className="size-3" />
                    {t('edit')}
                </Button>
                <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs px-2 gap-1"
                    onClick={() => onDuplicate(theme)}
                >
                    <Copy className="size-3" />
                    {t('duplicate')}
                </Button>
                <Button
                    size="sm"
                    variant="destructive"
                    className="h-7 text-xs px-2 gap-1"
                    disabled={isDeleting}
                    onClick={() => onDelete(theme)}
                >
                    {isDeleting ? (
                        <Spinner size="xs" />
                    ) : (
                        <Trash2 className="size-3" />
                    )}
                    {t('delete')}
                </Button>
            </BaseCardContent>
        </BaseCard>
    );
}

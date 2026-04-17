"use client";

import { Check, Copy, Loader, Palette, Pencil, Trash2 } from "lucide-react";

import { BaseCard, BaseCardContent, BaseCardHeader } from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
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
                            title="Color primario"
                        />
                        <div
                            className="size-4 rounded-full border border-border/50 shadow-sm"
                            style={{ backgroundColor: theme.backgroundColor }}
                            title="Fondo"
                        />
                        <div
                            className="size-4 rounded-full border border-border/50 shadow-sm"
                            style={{ backgroundColor: theme.textColor }}
                            title="Texto"
                        />
                    </div>
                }
                title={theme.name}
                description={`${theme.fontFamily} · ${theme.borderRadius}`}
                action={
                    theme.isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                            <Check className="size-3" />
                            Activo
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
                            <Loader className="size-3 animate-spin" />
                        ) : (
                            <Palette className="size-3" />
                        )}
                        Activar
                    </Button>
                )}
                <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs px-2 gap-1"
                    onClick={() => onEdit(theme)}
                >
                    <Pencil className="size-3" />
                    Editar
                </Button>
                <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs px-2 gap-1"
                    onClick={() => onDuplicate(theme)}
                >
                    <Copy className="size-3" />
                    Duplicar
                </Button>
                {!theme.isActive && (
                    <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs px-2 gap-1 text-destructive hover:text-destructive hover:bg-destructive/10"
                        disabled={isDeleting}
                        onClick={() => onDelete(theme)}
                    >
                        {isDeleting ? (
                            <Loader className="size-3 animate-spin" />
                        ) : (
                            <Trash2 className="size-3" />
                        )}
                        Eliminar
                    </Button>
                )}
            </BaseCardContent>
        </BaseCard>
    );
}

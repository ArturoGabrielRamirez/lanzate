"use client";

import { Plus } from "lucide-react";
import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";

import { BaseCard, BaseCardContent, BaseCardHeader } from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { activateStoreThemeAction } from "@/features/stores/actions/activate-store-theme.action";
import { createStoreThemeAction } from "@/features/stores/actions/create-store-theme.action";
import { deleteStoreThemeAction } from "@/features/stores/actions/delete-store-theme.action";
import { StoreThemeCard } from "@/features/stores/components/settings/appearance/store-theme-card";
import { StoreThemeEditorDialog } from "@/features/stores/components/settings/appearance/store-theme-editor-dialog";
import { StoreThemeEmptyState } from "@/features/stores/components/settings/appearance/store-theme-empty-state";
import type { StoreThemesManagerProps } from "@/features/stores/types/store-theme.types";

import type { Prisma, StoreTheme } from "@prisma/client";

export function StoreThemesManager({
    subdomain,
    initialThemes,
    onHoverTheme,
    onActivateTheme,
}: StoreThemesManagerProps) {
    const [themes, setThemes] = useState<StoreTheme[]>(initialThemes);
    const [editorOpen, setEditorOpen] = useState(false);
    const [editingTheme, setEditingTheme] = useState<StoreTheme | null>(null);
    const [activatingId, setActivatingId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [, startTransition] = useTransition();

    const handleEditorSuccess = useCallback((updated: StoreTheme) => {
        setThemes((prev) => {
            const idx = prev.findIndex((t) => t.id === updated.id);
            if (idx === -1) return [...prev, updated];
            return prev.map((t) => (t.id === updated.id ? updated : t));
        });
    }, []);

    const handleNewTheme = () => {
        setEditingTheme(null);
        setEditorOpen(true);
    };

    const handleEdit = (theme: StoreTheme) => {
        setEditingTheme(theme);
        setEditorOpen(true);
    };

    const handleActivate = (theme: StoreTheme) => {
        if (theme.isActive) return;
        setActivatingId(theme.id);
        startTransition(async () => {
            const result = await activateStoreThemeAction(subdomain, theme.id);
            setActivatingId(null);
            if (result.hasError) {
                toast.error("Error al activar el tema");
                return;
            }
            setThemes((prev) => prev.map((t) => ({ ...t, isActive: t.id === theme.id })));
            onActivateTheme?.(theme);
            toast.success("Tema activado en el storefront");
        });
    };

    const handleDuplicate = (theme: StoreTheme) => {
        startTransition(async () => {
            const result = await createStoreThemeAction(subdomain, {
                name: `${theme.name} (copia)`,
                primaryColor: theme.primaryColor,
                backgroundColor: theme.backgroundColor,
                textColor: theme.textColor,
                borderRadius: theme.borderRadius,
                fontFamily: theme.fontFamily,
                headerLayout: theme.headerLayout,
                showHeaderLogo: theme.showHeaderLogo,
                showFooter: theme.showFooter,
                homeSections: theme.homeSections as Prisma.InputJsonValue | null,
            });
            if (result.hasError || !result.payload) {
                toast.error("Error al duplicar el tema");
                return;
            }
            setThemes((prev) => [...prev, result.payload as StoreTheme]);
            toast.success("Tema duplicado");
        });
    };

    const handleDelete = (theme: StoreTheme) => {
        setDeletingId(theme.id);
        startTransition(async () => {
            const result = await deleteStoreThemeAction(subdomain, theme.id);
            setDeletingId(null);
            if (result.hasError) {
                toast.error("Error al eliminar el tema");
                return;
            }
            setThemes((prev) => {
                const remaining = prev.filter((t) => t.id !== theme.id);
                if (theme.isActive && remaining.length > 0) {
                    return remaining.map((t, i) => ({ ...t, isActive: i === 0 }));
                }
                return remaining;
            });
            toast.success("Tema eliminado");
        });
    };

    return (
        <>
            <BaseCard padding="none" rounded="md" grainy>
                <BaseCardHeader
                    title="Apariencia"
                    description="Personalizá el aspecto visual de tu tienda. Guardá múltiples temas y activá el que quieras."
                    className="px-4 pt-4 pb-2"
                    action={
                        <Button size="sm" variant="outline" onClick={handleNewTheme}>
                            <Plus className="size-3.5" />
                            Nuevo tema
                        </Button>
                    }
                />
                <BaseCardContent className="px-2 pb-2">
                    {themes.length === 0 ? (
                        <StoreThemeEmptyState onCreate={handleNewTheme} />
                    ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {themes.map((theme) => (
                                <div
                                    key={theme.id}
                                    onMouseEnter={() => onHoverTheme?.(theme)}
                                    onMouseLeave={() => onHoverTheme?.(null)}
                                >
                                    <StoreThemeCard
                                        theme={theme}
                                        isActivating={activatingId === theme.id}
                                        isDeleting={deletingId === theme.id}
                                        onEdit={handleEdit}
                                        onActivate={handleActivate}
                                        onDuplicate={handleDuplicate}
                                        onDelete={handleDelete}
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                </BaseCardContent>
            </BaseCard>

            <StoreThemeEditorDialog
                subdomain={subdomain}
                open={editorOpen}
                onOpenChange={setEditorOpen}
                theme={editingTheme}
                onSuccess={handleEditorSuccess}
            />
        </>
    );
}

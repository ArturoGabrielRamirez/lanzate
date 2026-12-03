"use client";

import { useTranslations } from "next-intl";
import {
  useCallback,
  useImperativeHandle,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/features/global/components/dialog/confirm-dialog";
import { Title } from "@/features/global/components/typography/title/title";
import { activateStoreThemeAction } from "@/features/stores/actions/activate-store-theme.action";
import { createStoreThemeAction } from "@/features/stores/actions/create-store-theme.action";
import { deleteStoreThemeAction } from "@/features/stores/actions/delete-store-theme.action";
import { StoreThemeCard } from "@/features/stores/components/settings/appearance/store-theme-card";
import { StoreThemeEditorDialog } from "@/features/stores/components/settings/appearance/store-theme-editor-dialog";
import { StoreThemeEmptyState } from "@/features/stores/components/settings/appearance/store-theme-empty-state";
import type {
  StoreThemesManagerHandle,
  StoreThemesManagerProps,
} from "@/features/stores/types/store-theme.types";

import type { Prisma, StoreTheme } from "@prisma/client";

export function StoreThemesManager({
  ref,
  subdomain,
  initialThemes,
  onHoverTheme,
  onActivateTheme,
}: StoreThemesManagerProps) {
  const t = useTranslations("store.appearance.themeCard");
  const tPage = useTranslations("store.settings.appearance");
  const [themes, setThemes] = useState<StoreTheme[]>(initialThemes);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTheme, setEditingTheme] = useState<StoreTheme | null>(null);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [themeToDelete, setThemeToDelete] = useState<StoreTheme | null>(null);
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

  useImperativeHandle(ref, () => ({ openNew: handleNewTheme }));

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
        toast.error(tPage("toasts.activateError"));
        return;
      }
      setThemes((prev) =>
        prev.map((t) => ({ ...t, isActive: t.id === theme.id })),
      );
      onActivateTheme?.(theme);
      toast.success(tPage("toasts.activateSuccess"));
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
        toast.error(tPage("toasts.duplicateError"));
        return;
      }
      setThemes((prev) => [...prev, result.payload as StoreTheme]);
      toast.success(tPage("toasts.duplicateSuccess"));
    });
  };

  const handleDelete = (theme: StoreTheme) => {
    setDeletingId(theme.id);
    startTransition(async () => {
      const result = await deleteStoreThemeAction(subdomain, theme.id);
      setDeletingId(null);
      setThemeToDelete(null);
      if (result.hasError) {
        toast.error(tPage("toasts.deleteError"));
        return;
      }
      setThemes((prev) => {
        const remaining = prev.filter((t) => t.id !== theme.id);
        if (theme.isActive && remaining.length > 0) {
          return remaining.map((t, i) => ({ ...t, isActive: i === 0 }));
        }
        return remaining;
      });
      toast.success(tPage("toasts.deleteSuccess"));
    });
  };

  return (
    <>
      {themes.length === 0 ? (
        <StoreThemeEmptyState onCreate={handleNewTheme} />
      ) : (
        <div className="flex flex-col gap-2">
          <Title size="xs" className="mb-2">
            {tPage("savedThemes")}
          </Title>
          <div className="grid grid-cols-1 gap-2">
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
                  onDelete={setThemeToDelete}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <StoreThemeEditorDialog
        subdomain={subdomain}
        open={editorOpen}
        onOpenChange={setEditorOpen}
        theme={editingTheme}
        onSuccess={handleEditorSuccess}
      />

      <ConfirmDialog
        open={themeToDelete !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setThemeToDelete(null);
        }}
        title={t("deleteConfirmTitle", { name: themeToDelete?.name ?? "" })}
        description={t("deleteConfirmDescription")}
        confirmLabel={t("deleteConfirmAction")} confirmAction="delete"
        variant="destructive"
        isPending={deletingId !== null}
        onConfirm={() => {
          if (themeToDelete) handleDelete(themeToDelete);
        }}
      />
    </>
  );
}

"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Button } from "@/features/global/components/button/button";
import { Text } from "@/features/global/components/typography/text/text";
import { getImportedDraftIdsAction } from "@/features/product-import/actions/get-imported-draft-ids.action";
import { useActivateImportedDrafts } from "@/features/product-import/hooks/use-activate-imported-drafts";
import type { ImportedDraftsBannerProps } from "@/features/product-import/types/product-import-ui.types";
import {
  clearImportedDraftIds,
  readImportedDraftIds,
} from "@/features/product-import/utils/imported-drafts-storage";

/**
 * Notice above the product list after an import: "Importaste N productos en borrador" with "Activar todos".
 * The ids are remembered in this browser; the server says how many are still drafts, and the notice goes away
 * by itself when none is (activated one by one, archived or deleted) or when the person closes it.
 */
export function ImportedDraftsBanner({ storeId, canActivate }: ImportedDraftsBannerProps) {
  const t = useTranslations("productImport.ui");
  const { activate, isActivating } = useActivateImportedDrafts(storeId);
  const [draftIds, setDraftIds] = useState<string[]>([]);

  useEffect(() => {
    let mounted = true;
    const remembered = readImportedDraftIds(storeId);
    if (remembered.length === 0) return;

    (async () => {
      const result = await getImportedDraftIdsAction(storeId, remembered);
      if (!mounted) return;
      const ids = result.hasError || !result.payload ? [] : result.payload.draftIds;
      if (ids.length === 0 && !result.hasError) clearImportedDraftIds(storeId);
      setDraftIds(ids);
    })();

    return () => {
      mounted = false;
    };
  }, [storeId]);

  if (draftIds.length === 0) return null;

  return (
    <BaseSurface variant="primary" padding="md" rounded="none" className="relative" role="status">
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={t("bannerClose")}
        className="absolute right-2 top-2"
        onClick={() => {
          clearImportedDraftIds(storeId);
          setDraftIds([]);
        }}
      >
        <X className="size-4" />
      </Button>

      <div className="flex flex-col gap-3 pr-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-0.5">
          <Text size="xs" tone="inherit" weight="semibold">{t("bannerMessage", { count: draftIds.length })}</Text>
          <Text size="caption">{t("bannerDescription")}</Text>
        </div>
        {canActivate && (
          <Button
            type="button"
            size="sm"
            isLoading={isActivating}
            className="sm:shrink-0"
            onClick={async () => {
              if (await activate(draftIds)) setDraftIds([]);
            }}
          >
            {t("activateAll")}
          </Button>
        )}
      </div>
    </BaseSurface>
  );
}

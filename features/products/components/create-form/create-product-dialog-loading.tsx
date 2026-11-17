"use client";

import { useTranslations } from "next-intl";

import {
  DialogContent,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Spinner } from "@/features/global/components/spinner/spinner";

/**
 * Shown inside the create-product dialog while the code of one of its phases is still downloading.
 * The phases are loaded on demand (see `preload-product-forms.ts`), and the trigger preloads them on
 * hover/focus/touch, so this is only seen on a slow connection or when the dialog opens from a
 * keyboard shortcut.
 */
export function CreateProductDialogLoading() {
  const t = useTranslations("form");

  return (
    <DialogContent className="sm:max-w-md">
      <DialogTitle className="sr-only">{t("loadingDefault")}</DialogTitle>
      <div className="flex min-h-40 items-center justify-center">
        <Spinner size="lg" label={t("loadingDefault")} />
      </div>
    </DialogContent>
  );
}

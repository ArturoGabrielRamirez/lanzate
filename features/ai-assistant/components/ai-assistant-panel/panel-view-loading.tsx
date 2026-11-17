"use client";

import { useTranslations } from "next-intl";

import { Spinner } from "@/features/global/components/spinner/spinner";

/**
 * Shown in the Navi panel's body while the code of one of its views is still downloading (they are
 * loaded on demand, see `preload-navi-panel.utils.ts`). The triggers preload the chat view, so this
 * is only seen on a slow connection or when the panel opens before the preload finishes.
 */
export function PanelViewLoading() {
  const t = useTranslations("form");

  return (
    <div className="flex flex-1 items-center justify-center">
      <Spinner size="lg" label={t("loadingDefault")} />
    </div>
  );
}

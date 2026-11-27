"use client";

import { useTranslations } from "next-intl";

import { Text } from "@/features/global/components/typography/text/text";
import type { ImportProgressStepProps } from "@/features/product-import/types/product-import-ui.types";

/** Third step: the import is running in chunks. A real bar (processed of total), not a spinner, since it can take minutes. */
export function ImportProgressStep({ progress, stopping }: ImportProgressStepProps) {
  const t = useTranslations("productImport.ui");
  const percent = progress.total === 0 ? 0 : Math.round((progress.processed / progress.total) * 100);

  return (
    <div className="flex flex-col gap-4 py-6">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={t("importingTitle")}
        className="h-2 w-full overflow-hidden bg-muted"
      >
        <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${percent}%` }} />
      </div>
      <Text size="xs" tone="inherit" align="center" mono>{t("progress", { processed: progress.processed, total: progress.total })}</Text>
      <Text size="caption" align="center">{stopping ? t("stopping") : t("keepOpen")}</Text>
    </div>
  );
}

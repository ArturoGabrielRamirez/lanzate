"use client";

import { Check, CheckCircle2, Download, SkipForward, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Button } from "@/features/global/components/button/button";
import { StatTile } from "@/features/global/components/stat-tile/stat-tile";
import { Text } from "@/features/global/components/typography/text/text";
import { ImportIssueList } from "@/features/product-import/components/import-issue-list";
import type { ImportDoneStepProps } from "@/features/product-import/types/product-import-ui.types";

/** Last step: what was created, what was left out and why, with "Activar todos" for the drafts just created. */
export function ImportDoneStep({
  summary,
  runFailed,
  reportRows,
  canActivate,
  isActivating,
  activatedCount,
  onActivate,
  onDownloadReport,
}: ImportDoneStepProps) {
  const t = useTranslations("productImport.ui");
  const failureRows = reportRows.filter((row) => row.kind === "failure");

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2">
        <StatTile icon={<CheckCircle2 className="size-3.5" />} label={t("statCreated")} value={summary.created} highlight />
        <StatTile icon={<SkipForward className="size-3.5" />} label={t("statSkipped")} value={summary.skipped} />
        <StatTile icon={<TriangleAlert className="size-3.5" />} label={t("statFailed")} value={summary.failed} />
      </div>

      {runFailed && (
        <BaseSurface variant="destructive" padding="sm" rounded="none" role="alert" className="text-sm">
          {t("runError")}
        </BaseSurface>
      )}
      {summary.stopped && !runFailed && (
        <BaseSurface variant="warning" padding="sm" rounded="none" role="status" className="text-sm">
          {t("stoppedNote")}
        </BaseSurface>
      )}

      {summary.created > 0 && (
        <BaseSurface variant="success" padding="md" rounded="none" className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-0.5">
            <Text size="inherit" tone="inherit" weight="medium">{t("createdTitle", { count: summary.created })}</Text>
            <Text size="caption">{activatedCount === null ? t("draftNotice") : t("activatedNotice")}</Text>
          </div>
          {canActivate &&
            (activatedCount === null ? (
              <Button type="button" size="sm" isLoading={isActivating} onClick={onActivate} className="sm:shrink-0">
                {t("activateAll")}
              </Button>
            ) : (
              <Button type="button" size="sm" variant="outline" disabled startIcon={<Check className="size-4" />} className="sm:shrink-0">
                {t("activatedLabel", { count: activatedCount })}
              </Button>
            ))}
        </BaseSurface>
      )}

      <ImportIssueList title={t("failuresTitle")} rows={failureRows} tone="danger" />

      {failureRows.length > 0 && (
        <Button
          type="button"
          variant="link"
          size="xs"
          startIcon={<Download className="size-3.5" />}
          className="h-auto self-start p-0"
          onClick={onDownloadReport}
        >
          {t("downloadReport")}
        </Button>
      )}
    </div>
  );
}

"use client";

import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { ImportDoneStep } from "@/features/product-import/components/import-done-step";
import { ImportPickStep } from "@/features/product-import/components/import-pick-step";
import { ImportPreviewStep } from "@/features/product-import/components/import-preview-step";
import { ImportProgressStep } from "@/features/product-import/components/import-progress-step";
import { IMPORT_REPORT_FILE_NAME } from "@/features/product-import/constants/product-import-ui.constants";
import { useActivateImportedDrafts } from "@/features/product-import/hooks/use-activate-imported-drafts";
import { useImportMessages } from "@/features/product-import/hooks/use-import-messages";
import { useProductImport } from "@/features/product-import/hooks/use-product-import";
import type { ProductImportContentProps } from "@/features/product-import/types/product-import-ui.types";
import { buildImportReportCsv } from "@/features/product-import/utils/build-import-report-csv";
import { buildImportReportRows } from "@/features/product-import/utils/build-import-report-rows";
import { downloadCsvFile } from "@/features/product-import/utils/download-csv-file";
import { useRouter } from "@/i18n/navigation";

/**
 * ProductImportContent - "Importar desde archivo" phase of the create product dialog.
 * Pick a CSV and the stock branch -> preview of what it creates and what it leaves out -> import in chunks
 * with a progress bar -> result, with "Activar todos" for the drafts just created.
 */
export function ProductImportContent({ storeId, onGoBack, onCancel }: ProductImportContentProps) {
  const t = useTranslations("productImport.ui");
  const router = useRouter();
  const flow = useProductImport(storeId);
  const { describeIssue, describeFailure, reportLabels } = useImportMessages();
  const { activate, isActivating, activatedCount } = useActivateImportedDrafts(storeId);
  const [stopping, setStopping] = useState(false);

  const { stage, fileState, summary } = flow;
  const parsed = fileState.status === "ready" ? fileState.result : null;
  const describe = useMemo(() => ({ issue: describeIssue, failure: describeFailure }), [describeIssue, describeFailure]);

  const errorRows = useMemo(
    () => buildImportReportRows({ errors: parsed?.errors ?? [], warnings: [], failures: [] }, describe),
    [parsed, describe]
  );
  const warningRows = useMemo(
    () => buildImportReportRows({ errors: [], warnings: parsed?.warnings ?? [], failures: [] }, describe),
    [parsed, describe]
  );
  const doneRows = useMemo(
    () => buildImportReportRows({ errors: parsed?.errors ?? [], warnings: parsed?.warnings ?? [], failures: summary.failures }, describe),
    [parsed, summary.failures, describe]
  );

  // The new drafts show in the list behind the dialog as soon as the import is over
  useEffect(() => {
    if (stage === "done" && summary.created > 0) router.refresh();
  }, [stage, summary.created, router]);

  const downloadReport = (rows: typeof doneRows) =>
    downloadCsvFile(IMPORT_REPORT_FILE_NAME, buildImportReportCsv(rows, reportLabels));

  const branchName = flow.branches.length > 1 ? (flow.branches.find((branch) => branch.id === flow.stockBranchId)?.name ?? null) : null;
  const canImport = parsed !== null && parsed.products.length > 0 && flow.stockBranchId !== null;

  const title =
    stage === "importing" ? t("importingTitle") : stage === "done" ? (summary.stopped ? t("stoppedTitle") : t("doneTitle")) : t("title");

  return (
    <DialogContent className="sm:max-w-3xl">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{stage === "pick" ? t("description") : stage === "preview" ? t("previewDescription") : ""}</DialogDescription>
      </DialogHeader>

      <div className="max-h-[60vh] overflow-y-auto px-1">
        {stage === "pick" && (
          <ImportPickStep
            context={flow.context}
            contextFailed={flow.contextFailed}
            fileState={fileState}
            isReading={flow.isReading}
            branches={flow.branches}
            stockBranchId={flow.stockBranchId}
            onBranchChange={flow.setChosenBranchId}
            onFile={flow.selectFile}
          />
        )}

        {stage === "preview" && parsed && flow.context && (
          <ImportPreviewStep
            fileName={fileState.status === "ready" ? fileState.fileName : ""}
            result={parsed}
            context={flow.context}
            branchName={branchName}
            errorRows={errorRows}
            warningRows={warningRows}
            onDownloadReport={() => downloadReport([...errorRows, ...warningRows])}
          />
        )}

        {stage === "importing" && <ImportProgressStep progress={flow.progress} stopping={stopping} />}

        {stage === "done" && (
          <ImportDoneStep
            summary={summary}
            runFailed={flow.runFailed}
            reportRows={doneRows}
            canActivate={flow.context?.canActivate ?? false}
            isActivating={isActivating}
            activatedCount={activatedCount}
            onActivate={() => activate(summary.createdIds)}
            onDownloadReport={() => downloadReport(doneRows)}
          />
        )}
      </div>

      <DialogFooter className="flex flex-row justify-between!">
        {stage === "pick" && (
          <>
            <Button variant="outline" onClick={onGoBack}>
              <ArrowLeft className="mr-2 size-4" />
              {t("goBack")}
            </Button>
            <CancelButton onClick={onCancel} label={t("cancel")} />
          </>
        )}

        {stage === "preview" && (
          <>
            <Button variant="outline" onClick={flow.backToPick}>
              <ArrowLeft className="mr-2 size-4" />
              {t("chooseAnother")}
            </Button>
            <div className="flex gap-2">
              <CancelButton onClick={onCancel} label={t("cancel")} />
              <Button disabled={!canImport} onClick={flow.startImport}>
                {t("import", { count: parsed?.products.length ?? 0 })}
              </Button>
            </div>
          </>
        )}

        {stage === "importing" && (
          <Button
            variant="outline"
            disabled={stopping}
            onClick={() => {
              setStopping(true);
              flow.stop();
            }}
          >
            {t("stop")}
          </Button>
        )}

        {stage === "done" && <Button onClick={onCancel}>{t("close")}</Button>}
      </DialogFooter>
    </DialogContent>
  );
}

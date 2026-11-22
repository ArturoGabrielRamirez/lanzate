"use client";

import { Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { ActionButton } from "@/features/global/components/button/action-button";
import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import {
  DialogBody,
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

      <DialogBody>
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
      </DialogBody>

      <DialogFooter layout="actions">
        {(stage === "pick" || stage === "preview") && (
          <CancelButton
            onClick={onCancel}
            label={t("cancel")}
            iconOnlyOnMobile={stage === "preview"}
            data-footer-align="start"
          />
        )}

        {stage === "pick" && <ActionButton action="back" label={t("goBack")} onClick={onGoBack} />}

        {stage === "preview" && (
          <>
            <ActionButton action="back" label={t("chooseAnother")} onClick={flow.backToPick} />
            <ActionButton
              action="finish"
              label={t("import", { count: parsed?.products.length ?? 0 })}
              disabled={!canImport}
              onClick={flow.startImport}
            />
          </>
        )}

        {stage === "importing" && (
          <Button
            variant="outline"
            disabled={stopping}
            startIcon={<Square className="size-4" />}
            onClick={() => {
              setStopping(true);
              flow.stop();
            }}
          >
            {t("stop")}
          </Button>
        )}

        {stage === "done" && <ActionButton action="done" label={t("close")} onClick={onCancel} />}
      </DialogFooter>
    </DialogContent>
  );
}

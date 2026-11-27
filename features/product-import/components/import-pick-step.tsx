"use client";

import { Download, FileSpreadsheet } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Button } from "@/features/global/components/button/button";
import { Spinner } from "@/features/global/components/spinner/spinner";
import { Text } from "@/features/global/components/typography/text/text";
import { IMPORT_ACCEPTED_FILES, IMPORT_TEMPLATE_FILE_NAME } from "@/features/product-import/constants/product-import-ui.constants";
import { MAX_IMPORT_ROWS } from "@/features/product-import/constants/product-import.constants";
import type { ImportPickStepProps } from "@/features/product-import/types/product-import-ui.types";
import { buildImportTemplateCsv } from "@/features/product-import/utils/build-import-template-csv";
import { downloadCsvFile } from "@/features/product-import/utils/download-csv-file";
import { InitialStockBranchField } from "@/features/products/components/create-form/initial-stock-branch-field";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * First step: choose the file, the branch that receives the stock, and see how many more products the plan
 * allows. The file is read in the browser as soon as it is chosen.
 */
export function ImportPickStep({
  context,
  contextFailed,
  fileState,
  isReading,
  branches,
  stockBranchId,
  onBranchChange,
  onFile,
}: ImportPickStepProps) {
  const t = useTranslations("productImport.ui");
  const tFields = useTranslations("productImport.fields");
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const disabled = !context || isReading || (context?.remaining ?? 0) === 0;

  const pick = (files: FileList | null) => {
    const file = files?.[0];
    if (file) onFile(file);
  };

  const problemText = (() => {
    if (fileState.status === "problem") return t(`fileProblems.${fileState.problem}`);
    if (fileState.status !== "rejected") return null;
    const { reason } = fileState;
    if (reason.reason === "EMPTY_FILE") return t("rejected.EMPTY_FILE");
    if (reason.reason === "TOO_MANY_ROWS") return t("rejected.TOO_MANY_ROWS", { rows: reason.rows, max: MAX_IMPORT_ROWS });
    return t("rejected.MISSING_COLUMNS", { columns: reason.missing.map((field) => tFields(field)).join(", ") });
  })();

  if (contextFailed) {
    return (
      <BaseSurface variant="destructive" padding="md" rounded="none" role="alert" className="text-sm">
        {t("contextError")}
      </BaseSurface>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {context ? (
        <BaseSurface variant="muted" padding="sm" rounded="none" className="text-sm">
          {context.remaining === 0
            ? t("planFull", { limit: context.limit })
            : t("planRemaining", { count: context.remaining, current: context.current, limit: context.limit })}
        </BaseSurface>
      ) : (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner size="sm" />
          {t("loadingStore")}
        </div>
      )}

      {branches.length > 1 && (
        <InitialStockBranchField branches={branches} value={stockBranchId} onChange={onBranchChange} />
      )}

      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled) pick(event.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center gap-3 border border-dashed border-border p-8 text-center transition-colors",
          dragging && "border-primary bg-primary/5",
          disabled && "opacity-60",
        )}
      >
        {isReading ? <Spinner size="lg" className="text-primary" /> : <FileSpreadsheet className="size-8 text-primary" aria-hidden="true" />}
        <Text size="xs" tone="inherit" weight="medium">{isReading ? t("reading") : t("dropLabel")}</Text>
        <Text size="caption">{t("dropHint", { max: MAX_IMPORT_ROWS })}</Text>
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => inputRef.current?.click()}>
          {t("chooseFile")}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept={IMPORT_ACCEPTED_FILES}
          className="sr-only"
          tabIndex={-1}
          aria-label={t("chooseFile")}
          onChange={(event) => {
            pick(event.target.files);
            event.target.value = "";
          }}
        />
      </div>

      {problemText && (
        <BaseSurface variant="destructive" padding="sm" rounded="none" role="alert" className="text-sm">
          {problemText}
        </BaseSurface>
      )}

      <div className="flex flex-col gap-2 text-xs text-muted-foreground">
        <Text size="inherit" tone="inherit">{t("excelHint")}</Text>
        <Text size="inherit" tone="inherit">{t("tiendanubeHint")}</Text>
        <Button
          type="button"
          variant="link"
          size="xs"
          startIcon={<Download className="size-3.5" />}
          className="h-auto self-start p-0"
          onClick={() => downloadCsvFile(IMPORT_TEMPLATE_FILE_NAME, buildImportTemplateCsv())}
        >
          {t("downloadTemplate")}
        </Button>
      </div>
    </div>
  );
}

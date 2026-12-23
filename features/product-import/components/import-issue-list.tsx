"use client";

import { useTranslations } from "next-intl";

import { Badge } from "@/features/global/components/badge/badge";
import { Text } from "@/features/global/components/typography/text/text";
import { IMPORT_PREVIEW_ISSUES } from "@/features/product-import/constants/product-import-ui.constants";
import type { ImportIssueListProps } from "@/features/product-import/types/product-import-ui.types";

/**
 * The first problems of a file or of a finished import, one per line ("Línea 12: Falta el nombre").
 * The rest are only counted: the full list is in the downloadable report.
 */
export function ImportIssueList({ title, rows, tone }: ImportIssueListProps) {
  const t = useTranslations("productImport.ui");
  if (rows.length === 0) return null;

  const shown = rows.slice(0, IMPORT_PREVIEW_ISSUES);
  const hidden = rows.length - shown.length;

  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{title}</h3>
      <ul className="flex flex-col gap-1.5">
        {shown.map((row, index) => (
          <li key={`${row.kind}-${row.line}-${index}`} className="flex items-start gap-2 text-sm">
            <Badge variant={tone === "danger" ? "danger" : "warning"} size="sm" className="shrink-0">
              {t("lineBadge", { line: row.line })}
            </Badge>
            <span className="min-w-0 break-words">
              {row.productName ? <strong className="font-medium">{row.productName}: </strong> : null}
              {row.message}
            </span>
          </li>
        ))}
      </ul>
      {hidden > 0 && <Text size="caption">{t("moreIssues", { count: hidden })}</Text>}
    </section>
  );
}

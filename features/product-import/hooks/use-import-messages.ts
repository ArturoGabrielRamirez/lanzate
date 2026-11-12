'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useMemo } from 'react';

import type { ImportFailure, ImportReportLabels } from '@/features/product-import/types/product-import-ui.types';
import type { ImportIssue } from '@/features/product-import/types/product-import.types';

/** The words of the import screen for a row problem, a product that was not created and the report header. */
export function useImportMessages() {
  const t = useTranslations('productImport');

  const describeIssue = useCallback(
    (issue: ImportIssue): string => {
      const field = issue.field ? t(`fields.${issue.field}`) : '';
      return t(`issues.${issue.code}`, { field });
    },
    [t]
  );

  const describeFailure = useCallback((failure: ImportFailure): string => t(`failures.${failure.code}`), [t]);

  const reportLabels = useMemo<ImportReportLabels>(
    () => ({
      line: t('report.line'),
      kind: t('report.kind'),
      product: t('report.product'),
      detail: t('report.detail'),
      kinds: { error: t('report.error'), warning: t('report.warning'), failure: t('report.failure') },
    }),
    [t]
  );

  return { describeIssue, describeFailure, reportLabels };
}

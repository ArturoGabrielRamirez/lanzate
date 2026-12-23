'use client';

/**
 * CloseReportButton (bloque 4, M13)
 *
 * Closes a pending lot report without applying it, from a button and its own
 * confirmation dialog:
 * - mode "reject": an approver's "Rechazar", next to "Aprobar"; reason required;
 * - mode "withdraw": "Retirar reporte" in the edit dialog; reason optional,
 *   only the reporter can (the server says so otherwise).
 * After it, the lot can be sold again.
 */

import { Undo2, XCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import * as yup from 'yup';

import { Button } from '@/features/global/components/button/button';
import { ReasonDialog } from '@/features/global/components/dialog/reason-dialog';
import { rejectBatchAdjustmentAction } from '@/features/product-expiry/actions/reject-batch-adjustment.action';
import { withdrawBatchReportAction } from '@/features/product-expiry/actions/withdraw-batch-report.action';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import type { CloseReportButtonProps } from '@/features/product-expiry/types';

import type { AnyObjectSchema } from 'yup';

const rejectSchema = yup.object({
  reason: yup.string().trim().max(500).required(PRODUCT_EXPIRY_ERROR_MESSAGES.REJECTION_REASON_REQUIRED),
});
const withdrawSchema = yup.object({
  reason: yup.string().trim().max(500).default(''),
});

export function CloseReportButton({ adjustmentId, subdomain, mode, disabled, onClosed }: CloseReportButtonProps) {
  const t = useTranslations(`store.productExpiry.${mode}`);
  const tGlobal = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const isReject = mode === 'reject';

  return (
    <>
      <Button
        type="button"
        variant="outline"
        startIcon={isReject ? <XCircle /> : <Undo2 />}
        onClick={() => setOpen(true)}
        disabled={disabled}
      >
        {t('button')}
      </Button>

      <ReasonDialog
        open={open}
        onOpenChange={setOpen}
        title={t('title')}
        description={t('description')}
        reasonLabel={t('reasonLabel')}
        reasonPlaceholder={t('reasonPlaceholder')}
        required={isReject}
        maxLength={500}
        schema={(isReject ? rejectSchema : withdrawSchema) as AnyObjectSchema}
        submitLabel={t('submit')}
        cancelLabel={t('cancel')}
        destructive={isReject}
        successMessage={tGlobal(
          isReject ? PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_ADJUSTMENT_REJECTED : PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_REPORT_WITHDRAWN,
        )}
        onSubmit={(reason) => {
          const action = isReject ? rejectBatchAdjustmentAction : withdrawBatchReportAction;
          return action(subdomain, { adjustmentId, reason: reason || null });
        }}
        onSuccess={() => {
          onClosed?.();
          router.refresh();
        }}
      />
    </>
  );
}

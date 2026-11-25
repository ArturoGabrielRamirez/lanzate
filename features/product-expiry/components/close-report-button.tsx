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

import { yupResolver } from '@hookform/resolvers/yup';
import { Undo2, XCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import * as yup from 'yup';

import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Form, InputField } from '@/features/global/components/form';
import { rejectBatchAdjustmentAction } from '@/features/product-expiry/actions/reject-batch-adjustment.action';
import { withdrawBatchReportAction } from '@/features/product-expiry/actions/withdraw-batch-report.action';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import type { CloseReportButtonProps } from '@/features/product-expiry/types';

import type { Resolver } from 'react-hook-form';

type CloseReportFormValues = { reason: string };

export function CloseReportButton({ adjustmentId, subdomain, mode, disabled, onClosed }: CloseReportButtonProps) {
  const t = useTranslations(`store.productExpiry.${mode}`);
  const tGlobal = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const reasonRequired = mode === 'reject';
  const schema = useMemo(
    () =>
      yup.object({
        reason: reasonRequired
          ? yup.string().trim().max(500).required(PRODUCT_EXPIRY_ERROR_MESSAGES.REJECTION_REASON_REQUIRED)
          : yup.string().trim().max(500).default(''),
      }),
    [reasonRequired],
  );

  return (
    <>
      <Button
        type="button"
        variant="outline"
        startIcon={mode === 'reject' ? <XCircle /> : <Undo2 />}
        onClick={() => setOpen(true)}
        disabled={disabled}
      >
        {t('button')}
      </Button>

      <Dialog open={open} onOpenChange={setOpen} responsive="drawer-mobile">
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <Form<CloseReportFormValues>
              resolver={yupResolver(schema) as Resolver<CloseReportFormValues>}
              defaultValues={{ reason: '' }}
              formAction={(values) => {
                const action = mode === 'reject' ? rejectBatchAdjustmentAction : withdrawBatchReportAction;
                return action(subdomain, { adjustmentId, reason: values.reason.trim() || null });
              }}
              onSuccess={() => {
                setOpen(false);
                onClosed?.();
                router.refresh();
              }}
              successMessage={tGlobal(
                mode === 'reject' ? PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_ADJUSTMENT_REJECTED : PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_REPORT_WITHDRAWN,
              )}
              contentButton={t('submit')}
              footer="dialog"
              submitAction="confirm"
              submitButtonVariant={mode === 'reject' ? 'destructive' : undefined}
              cancelLabel={t('cancel')}
            >
              <InputField
                name="reason"
                label={t('reasonLabel')}
                placeholder={t('reasonPlaceholder')}
                as="textarea"
                rows={3}
                maxLength={500}
                isRequired={reasonRequired}
              />
            </Form>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}

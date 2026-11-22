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
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { rejectBatchAdjustmentAction } from '@/features/product-expiry/actions/reject-batch-adjustment.action';
import { withdrawBatchReportAction } from '@/features/product-expiry/actions/withdraw-batch-report.action';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import type { CloseReportButtonProps } from '@/features/product-expiry/types';
import { Label } from '@/features/shadcn/components/ui/label';
import { Textarea } from '@/features/shadcn/components/ui/textarea';

export function CloseReportButton({ adjustmentId, subdomain, mode, disabled, onClosed }: CloseReportButtonProps) {
  const t = useTranslations(`store.productExpiry.${mode}`);
  const tGlobal = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [isPending, startTransition] = useTransition();

  const reasonRequired = mode === 'reject';

  function handleSubmit() {
    if (reasonRequired && !reason.trim()) {
      toast.error(tGlobal(PRODUCT_EXPIRY_ERROR_MESSAGES.REJECTION_REASON_REQUIRED));
      return;
    }
    startTransition(async () => {
      const action = mode === 'reject' ? rejectBatchAdjustmentAction : withdrawBatchReportAction;
      const result = await action(subdomain, { adjustmentId, reason: reason.trim() || null });
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tGlobal, tGlobal(PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED), result.messageValues));
        return;
      }
      toast.success(
        tGlobal(mode === 'reject' ? PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_ADJUSTMENT_REJECTED : PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_REPORT_WITHDRAWN),
      );
      setOpen(false);
      setReason('');
      onClosed?.();
      router.refresh();
    });
  }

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

            <div className="flex flex-col gap-1.5 py-2">
              <Label htmlFor={`close-report-${adjustmentId}`}>{t('reasonLabel')}</Label>
              <Textarea
                id={`close-report-${adjustmentId}`}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t('reasonPlaceholder')}
                maxLength={500}
                disabled={isPending}
              />
            </div>

            <DialogFooter>
              <CancelButton type="button" onClick={() => setOpen(false)} disabled={isPending} label={t('cancel')} />
              <Button
                type="button"
                variant={mode === 'reject' ? 'destructive' : 'default'}
                onClick={handleSubmit}
                isLoading={isPending}
                disabled={reasonRequired && !reason.trim()}
              >
                {t('submit')}
              </Button>
            </DialogFooter>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}

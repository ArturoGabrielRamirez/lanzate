/**
 * CancelDeletionDialog Component
 *
 * Simple confirmation modal for cancelling a pending account deletion.
 * No password re-entry required — the user is already authenticated.
 *
 * Includes an optional reason textarea.
 * Calls cancelDeletionAction on confirm; shows toast on error.
 * Invokes onSuccess callback and closes the modal on success.
 */

'use client';

import { CheckCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { DialogFormFooter } from '@/features/global/components/dialog/dialog-form-footer';
import { InputField } from '@/features/global/components/form';
import { Text } from '@/features/global/components/typography/text/text';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { cancelDeletionAction } from '@/features/profile/actions/cancel-deletion.action';
import type { CancelDeletionDialogProps } from '@/features/profile/types/deletion.types';

export function CancelDeletionDialog({
  open,
  onOpenChange,
  onSuccess,
}: CancelDeletionDialogProps) {
  const t = useTranslations('profile.dangerZone.cancelModal');
  const tRoot = useTranslations();
  const [reason, setReason] = useState('');
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(value: boolean) {
    if (!value) {
      setReason('');
    }
    onOpenChange(value);
  }

  function handleConfirm() {
    startTransition(async () => {
      const result = await cancelDeletionAction({ reason: reason.trim() || undefined });

      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tRoot, result.message));
        return;
      }

      handleOpenChange(false);
      onSuccess();
      toast.success(translateMessageKey(result.message, tRoot, result.message));
    });
  }

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <div className="space-y-4 pt-2">
            {/* Info alert */}
            <div className="flex items-start gap-3 rounded-md border border-blue-500/30 bg-blue-500/10 p-3">
              <CheckCircle className="mt-0.5 size-4 shrink-0 text-blue-400" />
              <Text size="xs">
                {t('info')}
              </Text>
            </div>

            {/* Optional reason */}
            <InputField
              as="textarea"
              label={t('reasonLabel')}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('reasonPlaceholder')}
              rows={3}
              disabled={isPending}
            />

            <DialogFormFooter
              submit="confirm"
              submitLabel={isPending ? t('loading') : t('confirmButton')}
              onSubmit={handleConfirm}
              cancelLabel={t('closeButton')}
              onCancel={() => handleOpenChange(false)}
              isPending={isPending}
            />
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

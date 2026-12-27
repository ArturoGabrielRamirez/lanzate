'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { toast } from 'sonner';

import { CloseCashShiftDialog } from '@/features/cash-registers/components/pos/close-cash-shift-dialog';
import { CloseCashShiftSourceContext } from '@/features/cash-registers/context/close-cash-shift-source-context';
import { useForeignCashShiftForClose } from '@/features/cash-registers/hooks/use-foreign-cash-shift-for-close';
import type { CloseForeignCashShiftDialogProps } from '@/features/cash-registers/types/cash-registers.types';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Spinner } from '@/features/global/components/spinner/spinner';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

/**
 * Close Foreign Cash Shift Dialog (stage 13, spec §6.3)
 *
 * A supervisor (or the owner) closes someone else's shift from the
 * cash-registers screen with the POS's own close dialog: this reads the shift
 * by id and hands it to `CloseCashShiftDialog` through
 * `CloseCashShiftSourceContext`. Whoever closes someone else's shift always
 * sees the expected (S2): the dialog decides it from `isSupervisor`, which the
 * read always answers true for them.
 *
 * The close dialog captures the shift when it mounts, so it is only mounted
 * once the shift has loaded; until then a small dialog with a spinner. If the
 * shift can't be read (closed in the meantime, no permission) the server's
 * message shows and nothing opens.
 */
export function CloseForeignCashShiftDialog({ shiftId, storeId, subdomain, onOpenChange }: CloseForeignCashShiftDialogProps) {
  const t = useTranslations();
  const tDialog = useTranslations('store.cashRegisters.closeShiftDialog');
  const source = useForeignCashShiftForClose(shiftId);
  const { status, errorMessage } = source;

  useEffect(() => {
    if (status !== 'error') return;
    toast.error(translateMessageKey(errorMessage ?? '', t, t('global.errors.unexpected')));
    onOpenChange(false);
  }, [status, errorMessage, t, onOpenChange]);

  if (status === 'error') return null;

  // Only while the first load is on its way: after the close the shift goes
  // away from the source, and the close dialog must stay for its step 5
  if (status === 'loading') {
    return (
      <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile">
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{tDialog('title')}</DialogTitle>
            <DialogDescription>{tDialog('loading')}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div className="flex justify-center py-6">
              <Spinner size="md" />
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <CloseCashShiftSourceContext.Provider value={source}>
      <CloseCashShiftDialog storeId={storeId} subdomain={subdomain} onOpenChange={onOpenChange} />
    </CloseCashShiftSourceContext.Provider>
  );
}

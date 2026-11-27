'use client';

import { RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { Text } from '@/features/global/components/typography/text/text';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { reopenCancelledOrderAction } from '@/features/sales/actions/reopen-cancelled-order.action';
import type { ReopenOrderButtonProps } from '@/features/sales/types/order-reopen.types';

/**
 * "Reactivar pedido" (M23): a cancelled order that was paid afterwards — a
 * Mercado Pago payment or a transfer that arrived late — goes back to open and
 * holds its stock again. When it can't (stock already taken, goods handed
 * over), the button is off and says why.
 */
export function ReopenOrderButton({ orderId, blocker }: ReopenOrderButtonProps) {
  const t = useTranslations('orders.detail.reopen');
  const tGlobal = useTranslations();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleConfirm = () => {
    const unexpectedError = translateMessageKey('global.errors.unexpected', tGlobal, 'Ocurrió un error inesperado');
    startTransition(async () => {
      try {
        const result = await reopenCancelledOrderAction({ orderId });
        if (result.hasError) {
          toast.error(translateMessageKey(result.message, tGlobal, unexpectedError, result.messageValues));
          return;
        }
        toast.success(translateMessageKey(result.message, tGlobal, unexpectedError));
        setOpen(false);
      } catch {
        toast.error(unexpectedError);
      }
    });
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="justify-start"
        startIcon={<RotateCcw className="size-3.5" />}
        disabled={blocker !== null}
        onClick={() => setOpen(true)}
      >
        {t('button')}
      </Button>
      {blocker && <Text size="caption" className="px-1">{t(`blocked.${blocker}`)}</Text>}
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t('confirmTitle')}
        description={t('confirmDescription')}
        confirmLabel={t('confirm')}
        isPending={isPending}
        onConfirm={handleConfirm}
      />
    </>
  );
}

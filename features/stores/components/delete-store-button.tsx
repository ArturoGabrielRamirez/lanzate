'use client';

import { AlertTriangle, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/features/global/components/dialog/dialog';
import { Item } from "@/features/global/components/item/item";
import { Spinner } from '@/features/global/components/spinner/spinner';
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { Input } from '@/features/shadcn/components/ui/input';
import { deleteStoreAction } from '@/features/stores/actions';
import type { DeleteStoreButtonProps } from '@/features/stores/types';

/**
 * DeleteStoreButton Component
 *
 * A button that opens a confirmation dialog to delete a store.
 * The user must type the exact store name before the confirm button is enabled.
 * Uses React's useTransition for pending state management.
 * Includes toast notifications and redirects to the stores list
 * after successful deletion.
 *
 * @example
 * ```tsx
 * <DeleteStoreButton store={store} />
 * ```
 */
export function DeleteStoreButton({ store }: DeleteStoreButtonProps) {
  const t = useTranslations('store.delete');
  const tCommon = useTranslations();
  const router = useRouter();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [confirmText, setConfirmText] = useState('');

  const isConfirmed = confirmText === store.name;

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    // Reset confirmation input whenever the dialog closes
    if (!nextOpen) {
      setConfirmText('');
    }
  };

  const handleDelete = () => {
    startTransition(async () => {
      toast.loading(t('messages.loading'), { id: 'delete-store' });

      try {
        const result = await deleteStoreAction(store.id);

        if (result.hasError) {
          toast.error(
            translateMessageKey(
              result.message,
              tCommon,
              t('messages.error'),
              result.messageValues
            ),
            { id: 'delete-store' }
          );
          return;
        }

        toast.success(t('messages.success'), { id: 'delete-store' });
        setOpen(false);
        router.push(`/${locale}/stores`);
      } catch (error) {
        console.error('Error deleting store:', error);
        toast.error(t('messages.error'), { id: 'delete-store' });
      }
    });
  };

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm">
          <Trash2 className="h-4 w-4 mr-2" />
          {t('button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('dialog.title')}</DialogTitle>
          <DialogDescription>
            {t('dialog.description', { storeName: store.name })}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Item
            layout="horizontal"
            size="sm"
            padding="sm"
            rounded="md"
            variant="destructive"
            icon={<AlertTriangle className="h-4 w-4" />}
            iconVariant="destructive"
            description={t('dialog.warning')}
          />
          <div className="space-y-2">
            <label htmlFor="confirm-store-name" className="text-sm font-medium">
              {t('dialog.confirmLabel', { storeName: store.name })}
            </label>
            <Input
              id="confirm-store-name"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={t('dialog.confirmPlaceholder')}
              disabled={isPending}
              autoComplete="off"
            />
          </div>
          <DialogFooter className="gap-2">
            <CancelButton
              onClick={() => handleOpenChange(false)}
              disabled={isPending}
              label={t('dialog.cancel')}
            />
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isPending || !isConfirmed}
            >
              {isPending ? (
                <>
                  <Spinner size="sm" className="mr-2" />
                  {t('messages.loading')}
                </>
              ) : (
                t('dialog.confirm')
              )}
            </Button>
          </DialogFooter>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

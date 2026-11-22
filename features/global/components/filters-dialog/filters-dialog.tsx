'use client';

import { Filter } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';

import { Badge } from '@/features/global/components/badge/badge';
import { ActionButton } from '@/features/global/components/button/action-button';
import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/features/global/components/dialog/dialog';
import { WithShortcut } from '@/features/global/components/keyboard-shortcuts/shortcut-hint';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { modalDepth } from '@/features/global/stores/modal-depth';
import type { FiltersDialogFieldProps, FiltersDialogProps } from '@/features/global/types/filters-dialog.types';
import { isTypingInInput } from '@/features/global/utils/is-typing-in-input';

/** Key that opens the filters dialog of the page (F = Filtros). */
export const FILTERS_DIALOG_HOTKEY = 'f';

/**
 * The "Filters" button of a filter row and the dialog it opens (a bottom drawer on
 * mobile). The button shows how many filters are on; the dialog lists the filters
 * passed as children (one FiltersDialogField each) and ends with "Clear filters" and
 * "Done" (filters apply as they change, so both close and there is no Cancel).
 *
 * Goes right after the SearchField of the row, before ActiveFiltersBadge. While it is
 * open, the list's keyboard shortcuts are blocked (modalDepth).
 *
 * F opens it on any page that has one (FILTERS_DIALOG_HOTKEY; the badge on the button
 * shows it in the inline hint mode), except while typing or with another dialog open.
 * A page shows one FiltersDialog at most, so the key is never ambiguous.
 */
export function FiltersDialog({
  count,
  onClear,
  isPending = false,
  open: controlledOpen,
  onOpenChange,
  children,
}: FiltersDialogProps) {
  const t = useTranslations('global.filtersDialog');
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;

  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  useHotkeys(FILTERS_DIALOG_HOTKEY, (event) => {
    if (open || isTypingInInput() || modalDepth.get() > 0) return;
    event.preventDefault();
    setOpen(true);
  });

  // Block list navigation shortcuts while the dialog is open
  useEffect(() => {
    if (!open) return;
    modalDepth.push();
    return () => {
      modalDepth.pop();
    };
  }, [open]);

  const handleClear = () => {
    onClear();
    setOpen(false);
  };

  const trigger = (
    <DialogTrigger asChild>
      <Button variant="outline" size="field" className="relative gap-2" aria-label={t('buttonAria')}>
        <Filter className="size-4" />
        <span className="text-xs font-medium max-md:hidden">{t('button')}</span>
        {count > 0 && (
          <Badge
            shape="circle"
            size="sm"
            variant="default"
            aria-hidden="true"
            className="absolute -right-1.5 -top-1.5 h-4 w-4 text-[10px]"
          >
            {count}
          </Badge>
        )}
      </Button>
    </DialogTrigger>
  );

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={setOpen}>
      <WithShortcut letter={FILTERS_DIALOG_HOTKEY.toUpperCase()}>{trigger}</WithShortcut>

      <DialogContent size="sm" className="pb-4" aria-describedby={undefined}>
        <DialogHeader className="p-0">
          <DialogTitle className="flex flex-col px-4 py-2 text-sm font-medium text-muted-foreground lg:px-0 lg:py-0">
            <span className="font-semibold text-foreground">{t('title')}</span>
            <span className="text-xs text-muted-foreground">
              {count > 0 ? t('active', { count }) : t('none')}
            </span>
          </DialogTitle>
        </DialogHeader>

        <DialogBody>
          <div className="flex flex-col gap-3">{children}</div>
        </DialogBody>

        {/* Filters apply as they change: both buttons close. No Cancel, there is nothing to undo */}
        {/* Clear on the left on desktop, and in the same row as Done on a phone (only two buttons) */}
        <DialogFooter layout="actions">
          <ActionButton
            action="clear"
            size="field"
            label={t('clear')}
            onClick={handleClear}
            disabled={count === 0 || isPending}
            data-footer-align="start"
          />
          <ActionButton action="done" size="field" label={t('done')} disabled={isPending} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** One filter inside FiltersDialog: its label and its control, full width. */
export function FiltersDialogField({ label, children }: FiltersDialogFieldProps) {
  return (
    <div className="flex flex-col gap-1.5 md:[&>button]:w-full">
      <Typography as="div" variant="eyebrow-sm" weight="bold" className="tracking-widest text-muted-foreground/80">
        {label}
      </Typography>
      {children}
    </div>
  );
}

'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import type { GuideDialogProps } from '@/features/onboarding/guides/types/guides.types';

const PRIMARY_FALLBACK_MS = 400;

/**
 * Common dialog of the first-time guides: title, description, body, an optional main action and
 * "Not now". Every way of closing it (Esc, the X, a click outside, either button) ends in
 * `onDismiss`, which is what writes the "already seen" flag.
 */
export function GuideDialog({
  open,
  onDismiss,
  title,
  description,
  children,
  primaryAction,
  dismissLabel,
  wide = false,
  onCloseAutoFocus,
}: GuideDialogProps) {
  const t = useTranslations('onboarding.guides.dialog');

  const handleOpenChange = (next: boolean) => {
    if (!next) onDismiss();
  };

  // The main action must not run while this dialog is still open (it could open another dialog on
  // top of it): close first, run it once the close finished (onCloseAutoFocus), with a timer as a
  // fallback for containers (the mobile drawer) that may not fire that event.
  const pendingPrimary = useRef<(() => void) | null>(null);

  const flushPrimary = () => {
    const run = pendingPrimary.current;
    pendingPrimary.current = null;
    run?.();
  };

  const handlePrimary = () => {
    pendingPrimary.current = primaryAction?.onClick ?? null;
    onDismiss();
    window.setTimeout(flushPrimary, PRIMARY_FALLBACK_MS);
  };

  const handleCloseAutoFocus = (event: Event) => {
    onCloseAutoFocus?.(event);
    flushPrimary();
  };

  // The main button has `autoFocus`: initial focus goes to the main action (Radix keeps focus that is already inside)
  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={handleOpenChange}>
      <DialogContent className={wide ? 'sm:max-w-2xl' : 'sm:max-w-md'} onCloseAutoFocus={handleCloseAutoFocus}>
        <DialogHeader className="max-sm:mb-4">
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <DialogBody>
          {children}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onDismiss}>
              {dismissLabel ?? t('later')}
            </Button>
            {primaryAction ? (
              <Button type="button" onClick={handlePrimary} autoFocus>
                {primaryAction.label}
              </Button>
            ) : null}
          </DialogFooter>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

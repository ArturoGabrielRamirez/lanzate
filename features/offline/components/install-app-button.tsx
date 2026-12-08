'use client';

import { Download01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { useInstallPrompt } from '@/features/offline/hooks/use-install-prompt';
import { DropDrawerItem } from '@/features/shadcn/components/ui/dropdrawer';

interface InstallAppButtonProps {
  /**
   * Called on iOS, where there is no install prompt. The dialog with the steps lives in the parent: this item
   * sits inside a menu that unmounts when it closes, and a dialog inside it would close with it.
   */
  onShowIosInstructions: () => void;
  /** `menu-item` (default): item of the user menu. `button`: plain button of the status panel. */
  variant?: 'menu-item' | 'button';
}

/**
 * "Install the app" item of the user menu (and, with `variant="button"`, the button of the global status panel). It renders nothing when the app is already installed, in Firefox on
 * desktop, or in a Chromium browser that has not offered the install event (yet).
 */
export function InstallAppButton({ onShowIosInstructions, variant = 'menu-item' }: InstallAppButtonProps) {
  const t = useTranslations('offline.install');
  const { canPromptInstall, promptInstall, platform, isInstalled } = useInstallPrompt();

  if (isInstalled) {
    return null;
  }

  const onInstall =
    platform === 'ios'
      ? onShowIosInstructions
      : platform === 'chromium' && canPromptInstall
        ? () => void promptInstall()
        : null;

  if (!onInstall) {
    return null;
  }

  if (variant === 'button') {
    return (
      <Button type="button" variant="outline" size="sm" onClick={onInstall} startIcon={<HugeiconsIcon icon={Download01Icon} className="h-4 w-4" />}>
        {t('button')}
      </Button>
    );
  }

  return (
    <DropDrawerItem onClick={onInstall} className="flex items-center gap-2">
      <HugeiconsIcon icon={Download01Icon} className="h-4 w-4" />
      {t('menuItem')}
    </DropDrawerItem>
  );
}

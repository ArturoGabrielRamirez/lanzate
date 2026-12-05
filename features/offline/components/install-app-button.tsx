'use client';

import { Download01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import { useInstallPrompt } from '@/features/offline/hooks/use-install-prompt';
import { DropDrawerItem } from '@/features/shadcn/components/ui/dropdrawer';

interface InstallAppButtonProps {
  /**
   * Called on iOS, where there is no install prompt. The dialog with the steps lives in the parent: this item
   * sits inside a menu that unmounts when it closes, and a dialog inside it would close with it.
   */
  onShowIosInstructions: () => void;
}

/**
 * "Install the app" item of the user menu. It renders nothing when the app is already installed, in Firefox on
 * desktop, or in a Chromium browser that has not offered the install event (yet).
 */
export function InstallAppButton({ onShowIosInstructions }: InstallAppButtonProps) {
  const t = useTranslations('offline.install');
  const { canPromptInstall, promptInstall, platform, isInstalled } = useInstallPrompt();

  if (isInstalled) {
    return null;
  }

  if (platform === 'ios') {
    return (
      <DropDrawerItem onClick={onShowIosInstructions} className="flex items-center gap-2">
        <HugeiconsIcon icon={Download01Icon} className="h-4 w-4" />
        {t('menuItem')}
      </DropDrawerItem>
    );
  }

  if (platform === 'chromium' && canPromptInstall) {
    return (
      <DropDrawerItem onClick={() => void promptInstall()} className="flex items-center gap-2">
        <HugeiconsIcon icon={Download01Icon} className="h-4 w-4" />
        {t('menuItem')}
      </DropDrawerItem>
    );
  }

  return null;
}

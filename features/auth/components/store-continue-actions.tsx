'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

import { handleSwitchAccountLogoutAction } from '@/features/auth/actions';
import type { StoreContinueActionsProps } from '@/features/auth/types/store-session.types';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { OfflineLogoutDialog } from '@/features/offline/components/offline-logout-dialog';
import { useOfflineSafeLogout } from '@/features/offline/hooks/use-offline-safe-logout';

/**
 * Store Continue Actions
 *
 * "Use another account" of the "Continue as..." screen: warns first, closes the
 * session of the root in this browser and goes to the login with a full
 * navigation (`replace`, so "Back" does not return to this screen). The address
 * is built on the server; the browser does not choose it.
 */
export function StoreContinueActions({ loginUrl, storeName }: StoreContinueActionsProps) {
  const t = useTranslations('auth.storeContinue');
  // Stays loading after a good logout until the page is replaced
  const [isLeaving, setIsLeaving] = useState(false);
  const logout = useOfflineSafeLogout({
    logoutAction: handleSwitchAccountLogoutAction,
    onServerSuccess: () => {
      setIsLeaving(true)
      window.location.replace(loginUrl)
    },
    onLocalSuccess: () => {
      setIsLeaving(true)
      window.location.replace(loginUrl)
    },
    onError: () => toast.error(t('logoutError')),
  })

  function handleUseOtherAccount() {
    void logout.requestLogout()
  }

  return (
    <div className="flex flex-col gap-3">
      <BaseSurface variant="warning" padding="sm" rounded="sm" role="status" className="flex items-start gap-2">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning-text" aria-hidden="true" />
        <Text size="sm" tone="warning" flush>
          {t('logoutWarning', { store: storeName })}
        </Text>
      </BaseSurface>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        isLoading={logout.isPending || isLeaving}
        onClick={handleUseOtherAccount}
      >
        {t('useOtherAccount')}
      </Button>
      <OfflineLogoutDialog
        open={logout.open}
        pendingCount={logout.pendingCount}
        isPending={logout.isPending}
        onOpenChange={(open) => open ? undefined : logout.cancelLogout()}
        onConfirm={logout.confirmLogout}
      />
    </div>
  );
}

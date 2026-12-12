'use client';

import { LogOut } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { handleLogoutAction } from '@/features/auth/actions/handle-logout.action';
import { Button } from "@/features/global/components/button/button";
import { LAYOUT_HOME_ROUTE } from '@/features/layout/constants/routes';
import { OfflineLogoutDialog } from '@/features/offline/components/offline-logout-dialog';
import { useOfflineSafeLogout } from '@/features/offline/hooks/use-offline-safe-logout';
import { getLocalLogoutDestination } from '@/features/offline/utils/get-local-logout-destination';

/**
 * Logout Button Component
 *
 * Client component that handles user logout.
 * Uses the logout Server Action and React's useTransition for pending state.
 *
 * Features:
 * - Calls logout Server Action
 * - Shows loading state during logout
 * - Redirects to landing page after successful logout
 * - Accessible with proper ARIA labels
 */
export function LogoutButton() {
  const t = useTranslations();
  const locale = useLocale();
  const [error, setError] = useState<string | null>(null);
  const logout = useOfflineSafeLogout({
    logoutAction: handleLogoutAction,
    onServerSuccess: () => window.location.assign(LAYOUT_HOME_ROUTE),
    onLocalSuccess: () => window.location.assign(getLocalLogoutDestination(locale, navigator.onLine)),
    onError: (message) => setError(message),
  });

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => void logout.requestLogout()}
        disabled={logout.isPending}
        aria-label={t('layout.userMenu.logout')}
        title={t('layout.userMenu.logout')}
      >
        <LogOut className="h-5 w-5" />
      </Button>
      {error && (
        <div className="absolute right-0 top-full mt-2 rounded-md bg-destructive px-3 py-2 text-xs text-destructive-foreground">
          {error}
        </div>
      )}
      <OfflineLogoutDialog
        open={logout.open}
        pendingCount={logout.pendingCount}
        isPending={logout.isPending}
        onOpenChange={(open) => open ? undefined : logout.cancelLogout()}
        onConfirm={logout.confirmLogout}
      />
    </>
  );
}

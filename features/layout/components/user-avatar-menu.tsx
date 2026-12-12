'use client';

/**
 * UserAvatar Menu Component (Client Component)
 *
 * Displays the user avatar with a dropdown/drawer menu
 * for profile options and logout.
 * Uses DropDrawer for responsive mobile/desktop experience.
 */

import {
  Compass01Icon,
  Home01Icon,
  HeadsetIcon,
  LogoutSquare01Icon,
  NoteEditIcon,
  SaleTag01Icon,
  Store01Icon,
  UserEdit01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

import { handleLogoutAction } from '@/features/auth/actions/handle-logout.action';
import { AUTH_DASHBOARD_ROUTE, AUTH_PROFILE_ROUTE } from '@/features/auth/constants';
import { DASHBOARD_STORES_ROUTE } from '@/features/dashboard/constants';
import { Avatar } from '@/features/global/components/avatar/avatar';
import {
  LAYOUT_HOME_ROUTE,
  LAYOUT_LEGAL_EDITOR_ROUTE,
  LAYOUT_NEW_SALE_ROUTE,
  LAYOUT_SUPPORT_REPLY_ROUTE,
} from '@/features/layout/constants/routes';
import type { UserAvatarMenuProps } from '@/features/layout/types';
import { InstallAppButton } from '@/features/offline/components/install-app-button';
import { IosInstallInstructionsDialog } from '@/features/offline/components/ios-install-instructions-dialog';
import { OfflineLogoutDialog } from '@/features/offline/components/offline-logout-dialog';
import { useOfflineSafeLogout } from '@/features/offline/hooks/use-offline-safe-logout';
import { getLocalLogoutDestination } from '@/features/offline/utils/get-local-logout-destination';
import { useOnboardingTour } from '@/features/onboarding/hooks/use-onboarding-tour';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { Link } from '@/i18n/navigation';


export function UserAvatarMenu({ user, isLanzateAgent }: UserAvatarMenuProps) {
  const router = useRouter();
  const t = useTranslations('layout.userMenu');
  const locale = useLocale();
  const { startTour } = useOnboardingTour();
  const [iosInstructionsOpen, setIosInstructionsOpen] = useState(false);

  const initials = user.name
    ? user.name
      .replace(/[._-]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
    : user.email.charAt(0).toUpperCase();

  const logout = useOfflineSafeLogout({
    logoutAction: handleLogoutAction,
    onServerSuccess: () => router.push(LAYOUT_HOME_ROUTE),
    onLocalSuccess: () => window.location.assign(getLocalLogoutDestination(locale, navigator.onLine)),
    onError: () => toast.error(t('loggingOutError')),
  });

  return (
    <>
    <DropDrawer>
      <DropDrawerTrigger asChild>
        <Avatar
          size='sm'
          src={user.image || ''}
          alt={user.name || t('avatarAlt')}
          fallback={initials}
          tooltip={t('openMenuTooltip')}
          shape='square'
        />
      </DropDrawerTrigger>

      <DropDrawerContent>
        <DropDrawerLabel description={user.email}>{user.name || t('defaultName')}</DropDrawerLabel>

        <DropDrawerSeparator />

        <DropDrawerGroup>
          <DropDrawerItem asChild>
            <Link href={AUTH_DASHBOARD_ROUTE} className="flex items-center gap-2">
              <HugeiconsIcon icon={Home01Icon} className="h-4 w-4" />
              {t('dashboard')}
            </Link>
          </DropDrawerItem>
          <DropDrawerItem asChild>
            <Link href={LAYOUT_NEW_SALE_ROUTE} className="flex items-center gap-2">
              <HugeiconsIcon icon={SaleTag01Icon} className="h-4 w-4" />
              {t('newSale')}
            </Link>
          </DropDrawerItem>
          <DropDrawerItem asChild>
            <Link href={DASHBOARD_STORES_ROUTE} className="flex items-center gap-2">
              <HugeiconsIcon icon={Store01Icon} className="h-4 w-4" />
              {t('stores')}
            </Link>
          </DropDrawerItem>
          <DropDrawerItem asChild>
            <Link href={AUTH_PROFILE_ROUTE} className="flex items-center gap-2">
              <HugeiconsIcon icon={UserEdit01Icon} className="h-4 w-4" />
              {t('profile')}
            </Link>
          </DropDrawerItem>
        </DropDrawerGroup>

        <DropDrawerSeparator />

        <DropDrawerGroup>
          <DropDrawerItem onClick={startTour} className="flex items-center gap-2">
            <HugeiconsIcon icon={Compass01Icon} className="h-4 w-4" />
            {t('replayTour')}
          </DropDrawerItem>
          <InstallAppButton onShowIosInstructions={() => setIosInstructionsOpen(true)} />
          {isLanzateAgent ? (
            <>
              <DropDrawerItem asChild>
                <Link href={LAYOUT_SUPPORT_REPLY_ROUTE} className="flex items-center gap-2">
                  <HugeiconsIcon icon={HeadsetIcon} className="h-4 w-4" />
                  {t('supportPanel')}
                </Link>
              </DropDrawerItem>
              <DropDrawerItem asChild>
                <Link href={LAYOUT_LEGAL_EDITOR_ROUTE} className="flex items-center gap-2">
                  <HugeiconsIcon icon={NoteEditIcon} className="h-4 w-4" />
                  {t('legalEditor')}
                </Link>
              </DropDrawerItem>
            </>
          ) : (
            <DropDrawerItem asChild>
              <span className="flex items-center gap-2 text-muted-foreground opacity-50 pointer-events-none">
                <HugeiconsIcon icon={HeadsetIcon} className="h-4 w-4" />
                {t('supportPanel')}
              </span>
            </DropDrawerItem>
          )}
          <DropDrawerItem
            variant="destructive"
            onClick={() => void logout.requestLogout()}
            disabled={logout.isPending}
            asChild
          >
            <div className="flex items-center gap-2">
              <HugeiconsIcon icon={LogoutSquare01Icon} className="h-4 w-4" />
              {logout.isPending ? t('loggingOut') : t('logout')}
            </div>
          </DropDrawerItem>
        </DropDrawerGroup>
      </DropDrawerContent>
    </DropDrawer>
      <IosInstallInstructionsDialog open={iosInstructionsOpen} onOpenChange={setIosInstructionsOpen} />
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

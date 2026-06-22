'use client';

/**
 * UserAvatar Menu Component (Client Component)
 *
 * Displays the user avatar with a dropdown/drawer menu
 * for profile options and logout.
 * Uses DropDrawer for responsive mobile/desktop experience.
 */

import {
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
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';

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
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/features/shadcn/components/ui/tooltip';
import { Link } from '@/i18n/navigation';


export function UserAvatarMenu({ user, isLanzateAgent }: UserAvatarMenuProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const t = useTranslations('layout.userMenu');

  const initials = user.name
    ? user.name
      .split(' ')
      .map((word) => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
    : user.email.charAt(0).toUpperCase();

  const handleLogout = () => {
    startTransition(async () => {
      await handleLogoutAction();
      router.push(LAYOUT_HOME_ROUTE);
    });
  };

  return (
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
        <DropDrawerLabel className="flex flex-col">
          <span className="font-semibold text-foreground">{user.name || t('defaultName')}</span>
          <span className="text-xs text-muted-foreground">{user.email}</span>
        </DropDrawerLabel>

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
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <DropDrawerItem disabled className="flex items-center gap-2 w-full">
                    <HugeiconsIcon icon={HeadsetIcon} className="h-4 w-4" />
                    {t('supportPanel')}
                  </DropDrawerItem>
                </div>
              </TooltipTrigger>
              <TooltipContent>Próximamente</TooltipContent>
            </Tooltip>
          )}
          <DropDrawerItem
            variant="destructive"
            onClick={handleLogout}
            disabled={isPending}
            asChild
          >
            <div className="flex items-center gap-2">
              <HugeiconsIcon icon={LogoutSquare01Icon} className="h-4 w-4" />
              {isPending ? t('loggingOut') : t('logout')}
            </div>
          </DropDrawerItem>
        </DropDrawerGroup>
      </DropDrawerContent>
    </DropDrawer>
  );
}

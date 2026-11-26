'use client';

import { Home, LogIn, LogOut, Package, User as UserIcon, UserRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';

import { handleLogoutAction } from '@/features/auth/actions';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { StorefrontAuthLink } from '@/features/storefront/components/storefront-auth-link';
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button';
import { StorefrontLink } from '@/features/storefront/components/ui/storefront-link';
import { STOREFRONT_PRODUCTS_ROUTE } from '@/features/storefront/constants';

interface StorefrontMobileMenuProps {
  subdomain: string;
  isAuthenticated: boolean;
  avatarUrl?: string | null;
  accountInitial?: string | null;
}

export function StorefrontMobileMenu({
  subdomain,
  isAuthenticated,
  avatarUrl,
  accountInitial,
}: StorefrontMobileMenuProps) {
  const t = useTranslations('storefront.header');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleLogout() {
    startTransition(async () => {
      await handleLogoutAction();
      router.push(`/s/${subdomain}`);
      router.refresh();
    });
  }

  return (
    <DropDrawer shouldScaleBackground={false}>
      <DropDrawerTrigger asChild>
        <StorefrontButton
          type="button"
          size="icon"
          aria-label={t('mobileMenu.title')}
          className="overflow-hidden rounded-full font-bold"
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : isAuthenticated ? (
            accountInitial ?? <UserRound className="h-4 w-4" />
          ) : (
            <UserRound className="h-5 w-5" />
          )}
        </StorefrontButton>
      </DropDrawerTrigger>

      <DropDrawerContent className="bg-[var(--sf-bg)] text-[var(--sf-text)]">
        <DropDrawerLabel>{t('mobileMenu.title')}</DropDrawerLabel>

        <DropDrawerGroup>
          <DropDrawerItem asChild>
            <StorefrontLink variant="plain" href={`/s/${subdomain}`} className="flex items-center gap-2">
              <Home className="h-4 w-4" />
              {t('home')}
            </StorefrontLink>
          </DropDrawerItem>
          <DropDrawerItem asChild>
            <StorefrontLink variant="plain"
              href={`/s/${subdomain}${STOREFRONT_PRODUCTS_ROUTE}`}
              className="flex items-center gap-2"
            >
              <Package className="h-4 w-4" />
              {t('products')}
            </StorefrontLink>
          </DropDrawerItem>
        </DropDrawerGroup>

        <DropDrawerSeparator />

        <DropDrawerGroup>
          {isAuthenticated ? (
            <>
              <DropDrawerItem asChild>
                <StorefrontLink variant="plain"
                  href={`/s/${subdomain}/my-orders`}
                  className="flex items-center gap-2"
                >
                  <Package className="h-4 w-4" />
                  {t('accountMenu.myOrders')}
                </StorefrontLink>
              </DropDrawerItem>
              <DropDrawerItem asChild>
                <StorefrontLink variant="plain"
                  href={`/s/${subdomain}/profile`}
                  className="flex items-center gap-2"
                >
                  <UserIcon className="h-4 w-4" />
                  {t('accountMenu.profile')}
                </StorefrontLink>
              </DropDrawerItem>
              <DropDrawerItem
                variant="destructive"
                disabled={isPending}
                onClick={handleLogout}
              >
                <LogOut className="h-4 w-4" />
                {t('accountMenu.logout')}
              </DropDrawerItem>
            </>
          ) : (
            <DropDrawerItem asChild>
              <StorefrontAuthLink page="login" className="flex items-center gap-2">
                <LogIn className="h-4 w-4" />
                {t('mobileMenu.login')}
              </StorefrontAuthLink>
            </DropDrawerItem>
          )}
        </DropDrawerGroup>
      </DropDrawerContent>
    </DropDrawer>
  );
}

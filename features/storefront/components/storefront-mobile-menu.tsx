'use client';

import { Home, LogIn, LogOut, Package, Undo2, User as UserIcon, UserRound } from 'lucide-react';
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
import { STOREFRONT_PRODUCTS_ROUTE, STOREFRONT_WITHDRAWAL_ROUTE } from '@/features/storefront/constants';
import { Link } from '@/i18n/navigation';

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
        <button
          type="button"
          aria-label={t('mobileMenu.title')}
          className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-bold text-white transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          style={!avatarUrl ? { backgroundColor: 'var(--sf-primary)' } : undefined}
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : isAuthenticated ? (
            accountInitial ?? <UserRound className="h-4 w-4" />
          ) : (
            <UserRound className="h-5 w-5" />
          )}
        </button>
      </DropDrawerTrigger>

      <DropDrawerContent className="bg-[var(--sf-bg)] text-[var(--sf-text)]">
        <DropDrawerLabel>{t('mobileMenu.title')}</DropDrawerLabel>

        <DropDrawerGroup>
          <DropDrawerItem asChild>
            <Link href={`/s/${subdomain}`} className="flex items-center gap-2">
              <Home className="h-4 w-4" />
              {t('home')}
            </Link>
          </DropDrawerItem>
          <DropDrawerItem asChild>
            <Link
              href={`/s/${subdomain}${STOREFRONT_PRODUCTS_ROUTE}`}
              className="flex items-center gap-2"
            >
              <Package className="h-4 w-4" />
              {t('products')}
            </Link>
          </DropDrawerItem>
          <DropDrawerItem asChild>
            <Link
              href={`/s/${subdomain}${STOREFRONT_WITHDRAWAL_ROUTE}`}
              className="flex items-center gap-2"
            >
              <Undo2 className="h-4 w-4" />
              {t('withdrawal')}
            </Link>
          </DropDrawerItem>
        </DropDrawerGroup>

        <DropDrawerSeparator />

        <DropDrawerGroup>
          {isAuthenticated ? (
            <>
              <DropDrawerItem asChild>
                <Link
                  href={`/s/${subdomain}/my-orders`}
                  className="flex items-center gap-2"
                >
                  <Package className="h-4 w-4" />
                  {t('accountMenu.myOrders')}
                </Link>
              </DropDrawerItem>
              <DropDrawerItem asChild>
                <Link
                  href={`/s/${subdomain}/profile`}
                  className="flex items-center gap-2"
                >
                  <UserIcon className="h-4 w-4" />
                  {t('accountMenu.profile')}
                </Link>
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

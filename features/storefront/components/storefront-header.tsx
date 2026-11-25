/**
 * Storefront Header Component
 *
 * Public header for the store's subdomain page.
 * Displays store logo (if available) or text initials, store name,
 * a "Products" navigation link (plus a "My orders" link when logged in),
 * a language switcher, a cart icon button, and an account icon.
 *
 * Account icon behavior (server-side auth check):
 * - Authenticated: circular avatar showing the first initial of user.email,
 *   opens a dropdown (My orders / Profile / Log out) — see StorefrontAccountMenu
 * - Unauthenticated: UserRound icon as a ghost button linking to the app's
 *   login page, coming back to the current store page (StorefrontAuthLink)
 *
 * This is a SERVER component — CartHeaderButton, StorefrontAccountMenu,
 * StorefrontLanguageSwitcher and CartDrawer are client islands rendered
 * independently inside the header.
 *
 * Respects theme.headerLayout for alignment:
 * - 'left'     → logo + nav left-aligned (default)
 * - 'centered' → everything centered
 * - 'right'    → content right-aligned
 */

import { UserRound } from 'lucide-react';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';

import { getUserBySupabaseId } from '@/features/auth/data';
import { Container } from '@/features/global/components/container';
import { Button } from '@/features/shadcn/components/ui/button';
import { CartDrawer } from '@/features/storefront/components/cart-drawer';
import { CartHeaderButton } from '@/features/storefront/components/cart-header-button';
import { StorefrontAccountMenu } from '@/features/storefront/components/storefront-account-menu';
import { StorefrontAuthLink } from '@/features/storefront/components/storefront-auth-link';
import { StorefrontLanguageSwitcher } from '@/features/storefront/components/storefront-language-switcher';
import { StorefrontMobileMenu } from '@/features/storefront/components/storefront-mobile-menu';
import { STOREFRONT_PRODUCTS_ROUTE, STOREFRONT_WITHDRAWAL_ROUTE } from '@/features/storefront/constants';
import type { StorefrontHeaderProps } from '@/features/storefront/types/storefront.types';
import { Link } from '@/i18n/navigation';
import { createClient } from '@/lib/supabase/server';

import type { User } from '@supabase/supabase-js';

export async function StorefrontHeader({ store, theme }: StorefrontHeaderProps) {
  const t = await getTranslations('storefront.header');

  // ── Auth check for account icon (fail-safe — public storefront) ──────────
  let user: User | null = null;
  let avatarUrl: string | null = null;
  let accountInitial: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    user = data.user;
    if (user) {
      const dbUser = await getUserBySupabaseId(user.id);
      avatarUrl = dbUser.avatarUrl ?? null;
      accountInitial = dbUser.email.charAt(0).toUpperCase();
    }
  } catch {
    // auth is optional on the storefront — never break the public page
  }

  const alignClass =
    theme.headerLayout === 'centered'
      ? 'justify-center'
      : theme.headerLayout === 'right'
        ? 'justify-end'
        : 'justify-between';

  // Derive the initial letter shown when no logo is available
  const initial = store.name.charAt(0).toUpperCase();


  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--sf-bg) 95%, transparent)',
        borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
      }}
    >
      <Container
        innerClassName={`flex items-center gap-4 py-4 ${alignClass}`}
      >
        {/* Brand */}
        <Link
          href={`/s/${store.subdomain}`}
          className="flex items-center gap-2.5 font-bold hover:opacity-80 transition-opacity"
          style={{ color: 'var(--sf-text)' }}
        >
          {theme.showHeaderLogo && store.logoUrl ? (
            <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-md">
              <Image
                src={store.logoUrl}
                alt={`${store.name} logo`}
                fill
                sizes="32px"
                className="object-cover"
              />
            </div>
          ) : (
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-sm font-bold text-white"
              style={{ backgroundColor: 'var(--sf-primary)' }}
              aria-hidden="true"
            >
              {initial}
            </div>
          )}
          <span className="text-lg leading-tight">{store.name}</span>
        </Link>

        {/* Navigation */}
        {theme.headerLayout !== 'centered' && (
          <nav className="hidden items-center gap-1 lg:flex">
            <Link
              href={`/s/${store.subdomain}${STOREFRONT_PRODUCTS_ROUTE}`}
              className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
              style={{ color: 'var(--sf-text)' }}
            >
              {t('products')}
            </Link>
            <Link
              href={`/s/${store.subdomain}${STOREFRONT_WITHDRAWAL_ROUTE}`}
              className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
              style={{ color: 'var(--sf-text)' }}
            >
              {t('withdrawal')}
            </Link>
            {user && (
              <Link
                href={`/s/${store.subdomain}/my-orders`}
                className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
                style={{ color: 'var(--sf-text)' }}
              >
                {t('myOrders')}
              </Link>
            )}
          </nav>
        )}

        {/* Centered layout navigation below brand */}
        {theme.headerLayout === 'centered' && (
          <nav className="absolute right-24 top-1/2 hidden -translate-y-1/2 items-center gap-1 lg:flex">
            <Link
              href={`/s/${store.subdomain}${STOREFRONT_PRODUCTS_ROUTE}`}
              className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
              style={{ color: 'var(--sf-text)' }}
            >
              {t('products')}
            </Link>
            <Link
              href={`/s/${store.subdomain}${STOREFRONT_WITHDRAWAL_ROUTE}`}
              className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
              style={{ color: 'var(--sf-text)' }}
            >
              {t('withdrawal')}
            </Link>
            {user && (
              <Link
                href={`/s/${store.subdomain}/my-orders`}
                className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
                style={{ color: 'var(--sf-text)' }}
              >
                {t('myOrders')}
              </Link>
            )}
          </nav>
        )}

        {/* Language switcher + Cart + Account — always at the right edge */}
        <div
          className={
            theme.headerLayout === 'centered'
              ? 'absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1'
              : 'ml-auto flex items-center gap-1'
          }
        >
          <StorefrontLanguageSwitcher />

          <CartHeaderButton />

          {/* Keep the existing account controls on desktop and use the drawer on mobile. */}
          {user ? (
            <>
              <div className="hidden lg:block">
                <StorefrontAccountMenu
                  subdomain={store.subdomain}
                  avatarUrl={avatarUrl}
                  accountInitial={accountInitial}
                />
              </div>
              <div className="lg:hidden">
                <StorefrontMobileMenu
                  subdomain={store.subdomain}
                  isAuthenticated
                  avatarUrl={avatarUrl}
                  accountInitial={accountInitial}
                />
              </div>
            </>
          ) : (
            <>
              <div className="hidden lg:block">
                <Button variant="ghost" size="icon" asChild>
                  {/* The app's own login page, back to this store page */}
                  <StorefrontAuthLink page="login" aria-label="Iniciar sesión">
                    <UserRound className="h-5 w-5" />
                  </StorefrontAuthLink>
                </Button>
              </div>
              <div className="lg:hidden">
                <StorefrontMobileMenu
                  subdomain={store.subdomain}
                  isAuthenticated={false}
                />
              </div>
            </>
          )}
        </div>
      </Container>

      {/* Cart drawer — mounted here so it's always in the DOM */}
      <CartDrawer subdomain={store.subdomain} />
    </header>
  );
}

'use client';

/**
 * Desktop Navigation Links Component (Client Component)
 *
 * Navigation links with active state detection.
 * Uses usePathname and useTranslations hooks for
 * routing awareness and internationalization.
 */

import { useTranslations } from 'next-intl';

import { AUTH_DASHBOARD_ROUTE, AUTH_PROFILE_ROUTE } from '@/features/auth/constants';
import { DASHBOARD_STORES_ROUTE } from '@/features/dashboard/constants';
import { Button } from "@/features/global/components/button/button";
import { LAYOUT_NEW_SALE_ROUTE } from '@/features/layout/constants/routes';
import type { DesktopNavLinksProps } from '@/features/layout/types';
import { ONBOARDING_IDS } from '@/features/onboarding/constants/onboarding-ids';
import { cn } from '@/features/shadcn/utils/cn';
import { Link, usePathname } from '@/i18n/navigation';


export function DesktopNavLinks({ className }: DesktopNavLinksProps) {
  const t = useTranslations('nav');
  const pathname = usePathname();

  const isActive = (path: string) => {
    return pathname.includes(path);
  };

  const navLinks: { href: string; label: string; key: string; letter: string; id?: string }[] = [
    { href: AUTH_DASHBOARD_ROUTE, label: t('dashboard'), key: 'dashboard', letter: 'D' },
    { href: LAYOUT_NEW_SALE_ROUTE, label: t('newSale'), key: 'new-sale', letter: 'N', id: ONBOARDING_IDS.newSaleDesktopLink },
    { href: DASHBOARD_STORES_ROUTE, label: t('stores'), key: 'stores', letter: 'T' },
    { href: AUTH_PROFILE_ROUTE, label: t('profile'), key: 'profile', letter: 'P' },
  ];

  return (
    <div className={cn('hidden items-center gap-1 md:flex', className)}>
      {navLinks.map((link) => (
        <Button
          key={link.key}
          id={link.id}
          variant="link"
          asChild
          shortcutKey={link.letter}
          className={cn(
            'font-mono text-[11px] uppercase tracking-wide',
            isActive(link.href) ? 'text-primary' : 'text-muted-foreground',
          )}
        >
          <Link href={link.href}>
            {link.label}
          </Link>
        </Button>
      ))}
    </div>
  );
}

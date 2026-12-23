/**
 * Section Header Component
 *
 * Reusable header for dashboard sections with consistent styling.
 * Supports optional count badge and "Ver más" link.
 *
 * @example
 * // With count and link
 * <SectionHeader title="Your Stores" count={2} href="/stores" />
 *
 * // Without count and link
 * <SectionHeader title="Tu feed" />
 *
 * // With custom link text
 * <SectionHeader title="Orders" count={5} href="/orders" linkText="View all" />
 */

"use client";

import { useTranslations } from 'next-intl';

import type { SectionHeaderProps } from '@/features/dashboard/types/store-stats';
import { Button } from "@/features/global/components/button/button";
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import { Link } from '@/i18n/navigation';

export function SectionHeader({
  title,
  count,
  loading,
  href,
  linkText,
  mobileAction,
  className,
}: SectionHeaderProps) {
  const t = useTranslations('dashboard.sectionHeader');

  return (
    <header className={`mb-4 sm:mb-2 flex items-center justify-between ${className ?? ''}`}>
      <span className="font-mono text-xs tracking-wide text-primary/80">
        {title}
        {loading ? (
          <>
            {' ('}
            <Skeleton className="inline-block h-3 w-4 align-middle" />
            {')'}
          </>
        ) : (
          count !== undefined && ` (${count})`
        )}
      </span>
      {mobileAction && <div className="md:hidden">{mobileAction}</div>}
      {href && (
        <Link href={href} className={mobileAction ? 'hidden md:inline-flex' : undefined}>
          <Button variant="link" className="text-primary hover:text-primary/80 pr-0">
            {linkText ?? t('viewMore')}
          </Button>
        </Link>
      )}
    </header>
  );
}

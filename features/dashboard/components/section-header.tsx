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
import { Title } from "@/features/global/components/typography/title/title";
import { Link } from '@/i18n/navigation';

export function SectionHeader({
  title,
  count,
  href,
  linkText,
  className,
}: SectionHeaderProps) {
  const t = useTranslations('dashboard.sectionHeader');

  return (
    <header className={`mb-1 lg:mb-2 flex items-center justify-between ${className ?? ''}`}>
      <Title size="xs" className='text-muted-foreground'>
        {title}
        {count !== undefined && ` (${count})`}
      </Title>
      {href && (
        <Link href={href}>
          <Button variant="link" className="text-primary hover:text-primary/80 pr-0">
            {linkText ?? t('viewMore')}
          </Button>
        </Link>
      )}
    </header>
  );
}

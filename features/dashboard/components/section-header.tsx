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

import Link from 'next/link';

import { DASHBOARD_SECTION_MORE_TEXT } from '@/features/dashboard/constants/dashboard.constants';
import type { SectionHeaderProps } from '@/features/dashboard/types/store-stats';
import { Button } from "@/features/global/components/button/button";
import { Title } from "@/features/global/components/typography/title/title";

export function SectionHeader({
  title,
  count,
  href,
  linkText = DASHBOARD_SECTION_MORE_TEXT,
  className,
}: SectionHeaderProps) {
  return (
    <div className={`mb-1 lg:mb-4 flex items-center justify-between ${className ?? ''}`}>
      <Title size="sm">
        {title}
        {count !== undefined && ` (${count})`}
      </Title>
      {href && (
        <Link href={href}>
          <Button variant="link" className="text-primary hover:text-primary/80 pr-0">
            {linkText}
          </Button>
        </Link>
      )}
    </div>
  );
}

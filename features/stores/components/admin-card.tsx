/**
 * Admin Card Component
 *
 * Card for the admin panel section showing a feature with icon, title, and subtitle.
 */

import { ChevronRight } from 'lucide-react';

import { RAISED_SURFACE_CLASSNAME } from '@/features/global/components/industrial-card/industrial-card-variants';
import { Item } from '@/features/global/components/item/item';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { cn } from '@/features/shadcn/utils/cn';
import type { AdminCardProps } from '@/features/stores/types';
import { Link } from '@/i18n/navigation';

export function AdminCard({
  icon: Icon,
  iconVariant = 'default',
  title,
  subtitle,
  href,
  disabled = false,
  className,
}: AdminCardProps) {
  const isNavigable = !!href && !disabled;

  const content = (
    <Item
      grainy
      layout="horizontal"
      variant="default"
      hover={isNavigable ? 'default' : 'none'}
      interactive={isNavigable}
      rounded="none"
      padding="sm"
      icon={<Icon className="size-5" />}
      iconVariant={iconVariant}
      iconRounded="none"
      iconTint="soft"
      hoverCorners
      label={title}
      description={<Typography as={"span"} variant='small' className="truncate text-muted-foreground">{subtitle}</Typography>}
      //description={subtitle}
      suffix={isNavigable ? <ChevronRight className="size-4 shrink-0 text-muted-foreground" /> : undefined}
      className={cn(RAISED_SURFACE_CLASSNAME, disabled ? 'opacity-50 cursor-not-allowed' : "h-full grow")}
    />
  );

  if (isNavigable) {
    return <Link href={href} className={className}>{content}</Link>;
  }

  return <div className={className}>{content}</div>;
}

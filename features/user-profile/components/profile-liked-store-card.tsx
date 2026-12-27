'use client';

import { Store } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Text } from '@/features/global/components/typography/text/text';
import type { ProfileLikedStoreCardProps } from '@/features/user-profile/types';
import { Link } from '@/i18n/navigation';

/** One liked store: its logo and name. */
export function ProfileLikedStoreCard({ item }: ProfileLikedStoreCardProps) {
  const t = useTranslations('userProfile.tabs.likesList');

  const card = (
    <IndustrialCard
      hover={Boolean(item.href)}
      grainy
      contentClassName="flex-row items-center gap-3 p-3"
      className={item.href ? undefined : 'opacity-70'}
    >
      <div className="relative h-12 w-12 shrink-0 overflow-hidden border border-border bg-muted">
        {item.logoUrl ? (
          <Image src={item.logoUrl} alt={item.storeName} fill sizes="48px" className="object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Store className="h-5 w-5 text-muted-foreground/40" aria-hidden />
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-0.5">
        <Text size="sm" tone="inherit" weight="medium" truncate>
          {item.storeName}
        </Text>
        {!item.href && (
          <Badge variant="outline" size="sm" className="w-fit">
            {t('unavailable')}
          </Badge>
        )}
      </div>
    </IndustrialCard>
  );

  return item.href ? (
    <Link href={item.href} className="block">
      {card}
    </Link>
  ) : (
    card
  );
}

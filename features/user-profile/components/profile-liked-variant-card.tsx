'use client';

import { Heart } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Text } from '@/features/global/components/typography/text/text';
import type { ProfileLikedVariantCardProps } from '@/features/user-profile/types';
import { Link } from '@/i18n/navigation';

/** One liked variant: its picture, product name and "Azul / S" label, under the store's name. */
export function ProfileLikedVariantCard({ item }: ProfileLikedVariantCardProps) {
  const t = useTranslations('userProfile.tabs.likesList');

  const card = (
    <IndustrialCard
      tag={item.storeName}
      hover={Boolean(item.href)}
      grainy
      contentClassName="flex-row items-center gap-3 p-3"
      className={item.href ? undefined : 'opacity-70'}
    >
      <div className="relative h-16 w-16 shrink-0 overflow-hidden border border-border bg-muted">
        {item.imageUrl ? (
          <Image src={item.imageUrl} alt={item.productName} fill sizes="64px" className="object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Heart className="h-5 w-5 text-muted-foreground/40" aria-hidden />
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-0.5">
        <Text size="sm" tone="inherit" weight="medium" clamp={2}>
          {item.productName}
        </Text>
        {item.variantLabel && <Text size="xs" truncate>{item.variantLabel}</Text>}
        {!item.href && (
          <Badge variant="outline" size="sm" className="mt-1 w-fit">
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

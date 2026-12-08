'use client';

import { ShoppingBag, Star, Store, UserPlus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { formatTimeAgo } from '@/features/global/utils/date-formatting';
import type { ProfileActivityItemProps } from '@/features/user-profile/types';
import { Link } from '@/i18n/navigation';

/** One line of the public activity feed: what happened, where, and when. */
export function ProfileActivityItem({ entry }: ProfileActivityItemProps) {
  const t = useTranslations('userProfile.tabs.feed');
  const locale = useLocale();

  const when = (
    <Text as="span" size="caption">
      {formatTimeAgo(entry.createdAt, locale)}
    </Text>
  );

  const content = (() => {
    switch (entry.kind) {
      case 'review':
        return {
          icon: <Star className="h-4 w-4" />,
          label: t('review', { product: entry.productName }),
          description: t('reviewRating', { rating: entry.rating, store: entry.storeName }),
          href: entry.productHref,
        };
      case 'store_created':
        return {
          icon: <Store className="h-4 w-4" />,
          label: t('storeCreated', { store: entry.storeName }),
          description: undefined,
          href: `/s/${entry.storeSubdomain}`,
        };
      case 'purchase':
        return {
          icon: <ShoppingBag className="h-4 w-4" />,
          label: t('purchase', { store: entry.storeName }),
          description: undefined,
          href: `/s/${entry.storeSubdomain}`,
        };
      case 'follow':
        return {
          icon: <UserPlus className="h-4 w-4" />,
          label: t('follow', { username: entry.username }),
          description: entry.displayName ?? undefined,
          href: `/u/${entry.username}`,
        };
    }
  })();

  return (
    <Link href={content.href} className="block">
      <Item icon={content.icon} label={content.label} description={content.description} suffix={when} hover="muted" />
    </Link>
  );
}

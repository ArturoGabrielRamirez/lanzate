'use client';

import { Clock, Heart, Lock, MessageSquare } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, useTransition } from 'react';

import { BaseCard } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/features/global/components/tabs/tabs';
import { Text } from '@/features/global/components/typography/text/text';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import { getLikedProductsAction } from '@/features/user-profile/actions/get-liked-products.action';
import { getPublicActivityAction } from '@/features/user-profile/actions/get-public-activity.action';
import { ProfileActivityItem } from '@/features/user-profile/components/profile-activity-item';
import type {
  LikedProductEntry,
  PublicActivityEntry,
  ProfileActivityTabProps,
  ProfileLikesTabProps,
  ProfileTabsProps,
} from '@/features/user-profile/types';

function ProfileActivityTab({ userId, isOwner, showActivity }: ProfileActivityTabProps) {
  const t = useTranslations('userProfile.tabs');
  const [entries, setEntries] = useState<PublicActivityEntry[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [loaded, setLoaded] = useState(false);

  // Only for the message: the server decides what is returned, whatever the client asks.
  const canSeeActivity = showActivity || isOwner;

  const loadPage = useCallback(
    (nextPage: number) => {
      startTransition(async () => {
        const result = await getPublicActivityAction(userId, nextPage);
        if (!result.hasError && result.payload) {
          const feed = result.payload;
          setEntries((current) => (nextPage === 1 ? feed.entries : [...current, ...feed.entries]));
          setHasMore(feed.hasMore);
          setPage(nextPage);
        }
        setLoaded(true);
      });
    },
    [userId],
  );

  useEffect(() => {
    if (!canSeeActivity) return;
    loadPage(1);
  }, [canSeeActivity, loadPage]);

  if (!canSeeActivity) {
    return (
      <EmptyState icon={<Lock />} title={t('activityHidden')} />
    );
  }

  if (isPending && !loaded) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-16 rounded-lg" aria-hidden />
        ))}
      </div>
    );
  }

  if (loaded && entries.length === 0) {
    return (
      <EmptyState icon={<Clock />} title={t('activityEmpty')} />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {entries.map((entry) => (
        <ProfileActivityItem key={entry.id} entry={entry} />
      ))}
      {hasMore && (
        <Button variant="outline" onClick={() => loadPage(page + 1)} isLoading={isPending} className="self-center">
          {t('feed.loadMore')}
        </Button>
      )}
    </div>
  );
}

function ProfileLikesTab({ userId, isOwner, showLikedProducts }: ProfileLikesTabProps) {
  const t = useTranslations('userProfile.tabs');
  const [items, setItems] = useState<LikedProductEntry[]>([]);
  const [isPending, startTransition] = useTransition();
  const [loaded, setLoaded] = useState(false);

  const canSeeItems = showLikedProducts || isOwner;

  useEffect(() => {
    if (!canSeeItems) return;

    startTransition(async () => {
      const result = await getLikedProductsAction(userId);
      if (!result.hasError && result.payload) {
        setItems(result.payload);
      }
      setLoaded(true);
    });
   
  }, [userId, canSeeItems]);

  if (!canSeeItems) {
    return (
      <EmptyState icon={<Lock />} title={t('likesHidden')} />
    );
  }

  if (isPending && !loaded) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-lg" aria-hidden />
        ))}
      </div>
    );
  }

  if (loaded && items.length === 0) {
    return (
      <EmptyState icon={<Heart />} title={t('likesEmpty')} />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((item) => {
        const primaryImage = item.product.images[0]?.url ?? null;
        const productHref = `/s/${item.product.store.subdomain}/products/${item.product.urlSlug ?? item.product.slug}`;

        return (
          <BaseCard key={item.id} variant="default" rounded="md" grainy>
            <Link href={productHref} className="flex gap-3 p-3 hover:bg-muted/30 transition-colors">
              {/* Product thumbnail */}
              <div className="relative h-20 w-20 shrink-0 rounded-md overflow-hidden bg-muted">
                {primaryImage ? (
                  <Image
                    src={primaryImage}
                    alt={item.product.name}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Heart className="h-6 w-6 text-muted-foreground/40" aria-hidden />
                  </div>
                )}
              </div>

              {/* Product info */}
              <div className="flex flex-col justify-center min-w-0 gap-0.5">
                <Text size="xs" tone="inherit" weight="medium" truncate>{item.product.name}</Text>
                <Text size="caption" truncate>
                  {item.product.store.name}
                </Text>
              </div>
            </Link>
          </BaseCard>
        );
      })}
    </div>
  );
}

function CommentsTabPlaceholder() {
  const t = useTranslations('userProfile.tabs');
  return (
    <EmptyState icon={<MessageSquare />} title={t('comments')} description={t('commentsComingSoon')} />
  );
}

export function ProfileTabs({
  userId,
  isOwner,
  showActivity,
  showLikedProducts,
}: ProfileTabsProps) {
  const t = useTranslations('userProfile.tabs');
  return (
    <Tabs defaultValue="activity" className="w-full">
      <TabsList>
        <TabsTrigger value="activity">{t('activity')}</TabsTrigger>
        <TabsTrigger value="likes">{t('likes')}</TabsTrigger>
        <TabsTrigger value="comments">{t('comments')}</TabsTrigger>
      </TabsList>

      <TabsContent value="activity" className="mt-4">
        <ProfileActivityTab
          userId={userId}
          isOwner={isOwner}
          showActivity={showActivity}
        />
      </TabsContent>

      <TabsContent value="likes" className="mt-4">
        <ProfileLikesTab
          userId={userId}
          isOwner={isOwner}
          showLikedProducts={showLikedProducts}
        />
      </TabsContent>

      <TabsContent value="comments" className="mt-4">
        <CommentsTabPlaceholder />
      </TabsContent>
    </Tabs>
  );
}

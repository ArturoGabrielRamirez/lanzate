'use client';

import { Clock, Heart, Lock, MessageSquare } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, useTransition } from 'react';

import { Button } from '@/features/global/components/button/button';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/features/global/components/tabs/tabs';
import { Text } from '@/features/global/components/typography/text/text';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import { getPublicActivityAction } from '@/features/user-profile/actions/get-public-activity.action';
import { getPublicLikedItemsAction } from '@/features/user-profile/actions/get-public-liked-items.action';
import { ProfileActivityItem } from '@/features/user-profile/components/profile-activity-item';
import { ProfileLikedStoreCard } from '@/features/user-profile/components/profile-liked-store-card';
import { ProfileLikedVariantCard } from '@/features/user-profile/components/profile-liked-variant-card';
import { PUBLIC_LIKES_PREVIEW_SIZE } from '@/features/user-profile/constants';
import { useProfileLikesDialog } from '@/features/user-profile/context/likes-dialog-context';
import type {
  PublicLikedItems,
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
          <Skeleton key={i} className="h-14 rounded-none" aria-hidden />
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
    <IndustrialCard
      tag={t('activity')}
      grainy
      contentClassName="divide-y divide-border"
      footer={
        hasMore ? (
          <Button variant="ghost" onClick={() => loadPage(page + 1)} isLoading={isPending} className="w-full rounded-none">
            {t('feed.loadMore')}
          </Button>
        ) : undefined
      }
    >
      {entries.map((entry) => (
        <ProfileActivityItem key={entry.id} entry={entry} />
      ))}
    </IndustrialCard>
  );
}

function ProfileLikesTab({ userId, isOwner, showLikedProducts }: ProfileLikesTabProps) {
  const t = useTranslations('userProfile.tabs');
  const [items, setItems] = useState<PublicLikedItems>({
    variants: { entries: [], hasMore: false, total: 0 },
    stores: { entries: [], hasMore: false, total: 0 },
  });
  const likesDialog = useProfileLikesDialog();
  const [isPending, startTransition] = useTransition();
  const [loaded, setLoaded] = useState(false);

  // Only for the message: the server decides what is returned, whatever the client asks.
  const canSeeItems = showLikedProducts || isOwner;

  useEffect(() => {
    if (!canSeeItems) return;

    startTransition(async () => {
      const result = await getPublicLikedItemsAction(userId, { kind: 'all', page: 1, limit: PUBLIC_LIKES_PREVIEW_SIZE });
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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-none" aria-hidden />
        ))}
      </div>
    );
  }

  if (loaded && items.variants.total === 0 && items.stores.total === 0) {
    return (
      <EmptyState icon={<Heart />} title={t('likesEmpty')} />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {items.variants.entries.length > 0 && (
        <section className="flex flex-col gap-3">
          <Text size="eyebrow" tone="primary">
            {t('likesList.products')}
          </Text>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.variants.entries.map((item) => (
              <ProfileLikedVariantCard key={item.id} item={item} />
            ))}
          </div>
          {items.variants.hasMore && likesDialog && (
            <Button variant="outline" onClick={() => likesDialog.openLikes('variants')} className="self-center">
              {t('likesList.seeAll', { count: items.variants.total })}
            </Button>
          )}
        </section>
      )}

      {items.stores.entries.length > 0 && (
        <section className="flex flex-col gap-3">
          <Text size="eyebrow" tone="primary">
            {t('likesList.stores')}
          </Text>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.stores.entries.map((item) => (
              <ProfileLikedStoreCard key={item.id} item={item} />
            ))}
          </div>
          {items.stores.hasMore && likesDialog && (
            <Button variant="outline" onClick={() => likesDialog.openLikes('stores')} className="self-center">
              {t('likesList.seeAll', { count: items.stores.total })}
            </Button>
          )}
        </section>
      )}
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

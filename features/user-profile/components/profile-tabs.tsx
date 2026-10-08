'use client';

import { Clock, Heart, Lock, MessageSquare } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';

import { ActivityLogCardDefault } from '@/features/activity-log/components/activity-log-card-default';
import type { ActivityLogEntry } from '@/features/activity-log/types';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/features/shadcn/components/ui/card';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/features/shadcn/components/ui/tabs';
import { getLikedProductsAction } from '@/features/user-profile/actions/get-liked-products.action';
import { getPublicActivityLogsAction } from '@/features/user-profile/actions/get-public-activity-logs.action';
import type {
  LikedProductEntry,
  ProfileActivityTabProps,
  ProfileLikesTabProps,
  ProfileTabsProps,
} from '@/features/user-profile/types';

function ProfileActivityTab({ userId, isOwner, showActivity }: ProfileActivityTabProps) {
  const t = useTranslations('userProfile.tabs');
  const [entries, setEntries] = useState<ActivityLogEntry[]>([]);
  const [isPending, startTransition] = useTransition();
  const [loaded, setLoaded] = useState(false);

  const visibilityScope: 'owner' | 'public' = isOwner ? 'owner' : 'public';
  const canSeeActivity = showActivity || isOwner;

  useEffect(() => {
    if (!canSeeActivity) return;

    startTransition(async () => {
      const result = await getPublicActivityLogsAction(userId, visibilityScope);
      if (!result.hasError && result.payload) {
        setEntries(result.payload.entries);
      }
      setLoaded(true);
    });
   
  }, [userId, visibilityScope, canSeeActivity]);

  if (!canSeeActivity) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10">
          <Lock className="h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground text-center">
            {t('activityHidden')}
          </p>
        </CardContent>
      </Card>
    );
  }

  if (isPending && !loaded) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="h-20 rounded-lg bg-muted/40 animate-pulse"
            aria-hidden
          />
        ))}
      </div>
    );
  }

  if (loaded && entries.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10">
          <Clock className="h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground text-center">
            {t('activityEmpty')}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {entries.map((entry) => (
        <ActivityLogCardDefault
          key={entry.id}
          entry={entry}
          subdomain=""
        />
      ))}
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
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10">
          <Lock className="h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground text-center">
            {t('likesHidden')}
          </p>
        </CardContent>
      </Card>
    );
  }

  if (isPending && !loaded) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-lg bg-muted/40 animate-pulse"
            aria-hidden
          />
        ))}
      </div>
    );
  }

  if (loaded && items.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10">
          <Heart className="h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground text-center">
            {t('likesEmpty')}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((item) => {
        const primaryImage = item.product.images[0]?.url ?? null;
        const productHref = `/s/${item.product.store.subdomain}/products/${item.product.urlSlug ?? item.product.slug}`;

        return (
          <Card key={item.id} className="py-0 overflow-hidden">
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
                <p className="text-sm font-medium truncate">{item.product.name}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {item.product.store.name}
                </p>
              </div>
            </Link>
          </Card>
        );
      })}
    </div>
  );
}

function CommentsTabPlaceholder() {
  const t = useTranslations('userProfile.tabs');
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <MessageSquare className="h-5 w-5 text-muted-foreground" aria-hidden />
          {t('comments')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-3 py-6">
        <p className="text-sm text-muted-foreground text-center">
          {t('commentsComingSoon')}
        </p>
      </CardContent>
    </Card>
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
      <TabsList className="w-full justify-start">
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

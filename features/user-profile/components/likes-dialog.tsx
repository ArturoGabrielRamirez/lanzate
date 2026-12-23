'use client';

import { Heart } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ActionButton } from '@/features/global/components/button/action-button';
import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/features/global/components/tabs/tabs';
import { Text } from '@/features/global/components/typography/text/text';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import { getPublicLikedItemsAction } from '@/features/user-profile/actions/get-public-liked-items.action';
import { ProfileLikedStoreCard } from '@/features/user-profile/components/profile-liked-store-card';
import { ProfileLikedVariantCard } from '@/features/user-profile/components/profile-liked-variant-card';
import { PUBLIC_LIKES_DIALOG_PAGE_SIZE } from '@/features/user-profile/constants';
import type { LikesDialogProps, PublicLikedItems, PublicLikedSection } from '@/features/user-profile/types';

const EMPTY: PublicLikedItems = {
  variants: { entries: [], hasMore: false, total: 0 },
  stores: { entries: [], hasMore: false, total: 0 },
};

/**
 * Everything a person liked, in a dialog: one tab for the products (variants) and one for the stores, each
 * with its total. A page of PUBLIC_LIKES_DIALOG_PAGE_SIZE loads when it opens and "Load more" adds the next
 * one to the section being looked at, so a long list never loads at once. The server decides what the
 * viewer may read; an empty answer shows as an empty list.
 */
export function LikesDialog({ userId, open, onOpenChange, initialSection }: LikesDialogProps) {
  const t = useTranslations('userProfile.likesDialog');
  const [section, setSection] = useState<PublicLikedSection>(initialSection);
  const [items, setItems] = useState<PublicLikedItems>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [loadingMore, setLoadingMore] = useState<PublicLikedSection | null>(null);
  // The next page of each section; a ref, so two quick clicks cannot ask for the same page twice
  const nextPage = useRef<Record<PublicLikedSection, number>>({ variants: 2, stores: 2 });

  // Opens on the requested tab and reads the first page of both sections again, so it is never stale
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setSection(initialSection);
    setLoaded(false);
    nextPage.current = { variants: 2, stores: 2 };

    getPublicLikedItemsAction(userId, { kind: 'all', page: 1, limit: PUBLIC_LIKES_DIALOG_PAGE_SIZE })
      .then((result) => {
        if (cancelled) return;
        setItems(!result.hasError && result.payload ? result.payload : EMPTY);
      })
      .catch(() => {
        if (!cancelled) setItems(EMPTY);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [open, userId, initialSection]);

  const loadMore = useCallback(
    async (target: PublicLikedSection) => {
      setLoadingMore(target);
      const page = nextPage.current[target]++;
      try {
        const result = await getPublicLikedItemsAction(userId, {
          kind: target,
          page,
          limit: PUBLIC_LIKES_DIALOG_PAGE_SIZE,
        });
        if (result.hasError || !result.payload) return;
        const next = result.payload;
        setItems((current) => ({
          // A like given while the dialog is open can shift a row onto the next page: skip repeats by id
          variants:
            target === 'variants'
              ? {
                  ...next.variants,
                  entries: [
                    ...current.variants.entries,
                    ...next.variants.entries.filter((e) => !current.variants.entries.some((c) => c.id === e.id)),
                  ],
                }
              : current.variants,
          stores:
            target === 'stores'
              ? {
                  ...next.stores,
                  entries: [
                    ...current.stores.entries,
                    ...next.stores.entries.filter((e) => !current.stores.entries.some((c) => c.id === e.id)),
                  ],
                }
              : current.stores,
        }));
      } finally {
        setLoadingMore(null);
      }
    },
    [userId],
  );

  const loadMoreButton = (target: PublicLikedSection, hasMore: boolean) =>
    hasMore ? (
      <Button
        variant="outline"
        onClick={() => loadMore(target)}
        isLoading={loadingMore === target}
        className="self-center"
      >
        {t('loadMore')}
      </Button>
    ) : null;

  const loading = (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-24 rounded-none" aria-hidden />
      ))}
    </div>
  );

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Tabs value={section} onValueChange={(value) => setSection(value as PublicLikedSection)}>
            <TabsList>
              <TabsTrigger value="variants">
                {t('products')}
                {loaded && <Text as="span" size="xs" mono tabular className="ml-1.5">{items.variants.total}</Text>}
              </TabsTrigger>
              <TabsTrigger value="stores">
                {t('stores')}
                {loaded && <Text as="span" size="xs" mono tabular className="ml-1.5">{items.stores.total}</Text>}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="variants" className="mt-4">
              {!loaded ? (
                loading
              ) : items.variants.entries.length === 0 ? (
                <EmptyState size="compact" icon={<Heart />} title={t('emptyProducts')} />
              ) : (
                <div className="flex flex-col gap-3">
                  {items.variants.entries.map((item) => (
                    <ProfileLikedVariantCard key={item.id} item={item} />
                  ))}
                  {loadMoreButton('variants', items.variants.hasMore)}
                </div>
              )}
            </TabsContent>

            <TabsContent value="stores" className="mt-4">
              {!loaded ? (
                loading
              ) : items.stores.entries.length === 0 ? (
                <EmptyState size="compact" icon={<Heart />} title={t('emptyStores')} />
              ) : (
                <div className="flex flex-col gap-3">
                  {items.stores.entries.map((item) => (
                    <ProfileLikedStoreCard key={item.id} item={item} />
                  ))}
                  {loadMoreButton('stores', items.stores.hasMore)}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </DialogBody>
        {/* A list to look at: one button to close it */}
        <DialogFooter>
          <ActionButton action="done" label={t('closeButton')} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

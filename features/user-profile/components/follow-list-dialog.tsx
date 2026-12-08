'use client';

import { Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Avatar } from '@/features/global/components/avatar/avatar';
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
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import { getFollowersAction } from '@/features/user-profile/actions/get-followers.action';
import { getFollowingAction } from '@/features/user-profile/actions/get-following.action';
import { PUBLIC_FOLLOW_LIST_PAGE_SIZE } from '@/features/user-profile/constants';
import type { FollowListDialogProps, FollowListPage, FollowUserEntry } from '@/features/user-profile/types';
import { Link } from '@/i18n/navigation';

const EMPTY: FollowListPage = { entries: [], hasMore: false, total: 0 };

/**
 * The people who follow a profile, or the ones it follows, in a dialog. A page of
 * PUBLIC_FOLLOW_LIST_PAGE_SIZE loads when it opens and "Load more" adds the next one, so a long list never
 * loads at once. The server decides whether the viewer may read the list; an empty answer shows as an empty
 * list. Both lists share this dialog: only the action and the texts change.
 */
export function FollowListDialog({ userId, open, onOpenChange, direction }: FollowListDialogProps) {
  const t = useTranslations(direction === 'followers' ? 'userProfile.followersDrawer' : 'userProfile.followingDrawer');
  const [list, setList] = useState<FollowListPage>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  // The next page; a ref, so two quick clicks cannot ask for the same page twice
  const nextPage = useRef(2);

  const fetchPage = useCallback(
    (page: number) =>
      (direction === 'followers' ? getFollowersAction : getFollowingAction)(userId, {
        page,
        limit: PUBLIC_FOLLOW_LIST_PAGE_SIZE,
      }),
    [direction, userId],
  );

  // Reads the first page again every time it opens, so it is never stale
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoaded(false);
    nextPage.current = 2;

    fetchPage(1)
      .then((result) => {
        if (!cancelled) setList(!result.hasError && result.payload ? result.payload : EMPTY);
      })
      .catch(() => {
        if (!cancelled) setList(EMPTY);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [open, fetchPage]);

  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    const page = nextPage.current++;
    try {
      const result = await fetchPage(page);
      if (result.hasError || !result.payload) return;
      const next = result.payload;
      setList((current) => ({
        ...next,
        // A follow made while the dialog is open can shift a row onto the next page: skip repeats by id
        entries: [...current.entries, ...next.entries.filter((e) => !current.entries.some((c) => c.id === e.id))],
      }));
    } finally {
      setLoadingMore(false);
    }
  }, [fetchPage]);

  const row = (person: FollowUserEntry) => {
    if (person.isAnonymized) {
      return (
        <Item
          key={person.id}
          variant="ghost"
          rounded="none"
          padding="sm"
          size="sm"
          icon={<Avatar alt={t('deletedAccount')} fallback={t('deletedAccount').charAt(0).toUpperCase()} size="sm" shape="square" />}
          iconVariant="ghost"
          iconRounded="none"
          label={<span className="italic">{t('deletedAccount')}</span>}
        />
      );
    }

    const name = person.displayName ?? person.username;
    return (
      <Link key={person.id} href={`/u/${person.username}`} className="block" onClick={() => onOpenChange(false)}>
        <Item
          variant="ghost"
          rounded="none"
          padding="sm"
          size="sm"
          hover="muted"
          icon={<Avatar src={person.avatarUrl ?? undefined} alt={name} fallback={name.charAt(0).toUpperCase()} size="sm" shape="square" />}
          iconVariant="ghost"
          iconRounded="none"
          label={name}
          description={`@${person.username}`}
        />
      </Link>
    );
  };

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          {!loaded ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 rounded-none" aria-hidden />
              ))}
            </div>
          ) : list.entries.length === 0 ? (
            <EmptyState size="compact" icon={<Users />} title={t('empty')} />
          ) : (
            <div className="flex flex-col gap-3">
              <Text size="caption" mono tabular>
                {t('total', { count: list.total })}
              </Text>
              <div className="flex flex-col divide-y divide-border border border-border">{list.entries.map(row)}</div>
              {list.hasMore && (
                <Button variant="outline" onClick={loadMore} isLoading={loadingMore} className="self-center">
                  {t('loadMore')}
                </Button>
              )}
            </div>
          )}
        </DialogBody>
        {/* A list to look at: one button to close it */}
        <DialogFooter>
          <ActionButton action="done" label={t('closeButton')} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

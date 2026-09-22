'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Button } from '@/features/global/components/button/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/features/shadcn/components/ui/drawer';
import { getFollowingAction } from '@/features/user-profile/actions/get-following.action';
import type { FollowUserEntry, StatsDrawerProps } from '@/features/user-profile/types';

export function FollowingDrawer({ userId, open, onOpenChange }: StatsDrawerProps) {
  const t = useTranslations('userProfile.followingDrawer');
  const [following, setFollowing] = useState<FollowUserEntry[]>([]);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    startTransition(async () => {
      const result = await getFollowingAction(userId);
      if (!result.hasError && result.payload) {
        setFollowing(result.payload);
      }
    });
  }, [open, userId]);

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t('title')}</DrawerTitle>
        </DrawerHeader>
        <div className="px-4 pb-6">
          {isPending ? (
            <p className="text-sm text-muted-foreground text-center py-6">{t('loading')}</p>
          ) : following.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              {t('empty')}
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {following.map((entry) => (
                <li key={entry.id} className="flex items-center gap-3 py-3">
                  <Avatar
                    src={entry.avatarUrl ?? undefined}
                    alt={entry.displayName ?? entry.username}
                    fallback={(entry.displayName ?? entry.username).charAt(0).toUpperCase()}
                    size="sm"
                    shape="circle"
                  />
                  <Link
                    href={`/u/${entry.username}`}
                    className="flex-1 min-w-0"
                    onClick={() => onOpenChange(false)}
                  >
                    {entry.displayName && (
                      <p className="text-sm font-medium truncate">{entry.displayName}</p>
                    )}
                    <p className="text-xs text-muted-foreground truncate">@{entry.username}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <DrawerClose asChild>
            <Button variant="outline" className="w-full mt-4">
              {t('closeButton')}
            </Button>
          </DrawerClose>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

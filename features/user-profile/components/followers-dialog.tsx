'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { ActionButton } from '@/features/global/components/button/action-button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Text } from '@/features/global/components/typography/text/text';
import { getFollowersAction } from '@/features/user-profile/actions/get-followers.action';
import type { FollowUserEntry, StatsDialogProps } from '@/features/user-profile/types';

export function FollowersDialog({ userId, open, onOpenChange }: StatsDialogProps) {
  const t = useTranslations('userProfile.followersDrawer');
  const [followers, setFollowers] = useState<FollowUserEntry[]>([]);
  const [isPending, startTransition] = useTransition();

  // Fetch followers when the drawer opens
  useEffect(() => {
    if (!open) return;
    startTransition(async () => {
      const result = await getFollowersAction(userId);
      if (!result.hasError && result.payload) {
        setFollowers(result.payload);
      }
    });
  }, [open, userId]);

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>
        <div>
          {isPending ? (
            <Text size="xs" align="center" className="py-6">{t('loading')}</Text>
          ) : followers.length === 0 ? (
            <Text size="xs" align="center" className="py-6">
              {t('empty')}
            </Text>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {followers.map((follower) => {
                if (follower.isAnonymized) {
                  return (
                    <li key={follower.id} className="flex items-center gap-3 py-3">
                      <Avatar
                        alt={t('deletedAccount')}
                        fallback={t('deletedAccount').charAt(0).toUpperCase()}
                        size="sm"
                        shape="circle"
                      />
                      <Text size="xs" truncate className="flex-1 min-w-0 italic">
                        {t('deletedAccount')}
                      </Text>
                    </li>
                  );
                }
                return (
                  <li key={follower.id} className="flex items-center gap-3 py-3">
                    <Avatar
                      src={follower.avatarUrl ?? undefined}
                      alt={follower.displayName ?? follower.username}
                      fallback={(follower.displayName ?? follower.username).charAt(0).toUpperCase()}
                      size="sm"
                      shape="circle"
                    />
                    <Link
                      href={`/u/${follower.username}`}
                      className="flex-1 min-w-0"
                      onClick={() => onOpenChange(false)}
                    >
                      {follower.displayName && (
                        <Text size="xs" tone="inherit" weight="medium" truncate>{follower.displayName}</Text>
                      )}
                      <Text size="caption" truncate>@{follower.username}</Text>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        </DialogBody>
        {/* A list to look at: one button to close it */}
        <DialogFooter>
          <ActionButton action="done" label={t('closeButton')} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

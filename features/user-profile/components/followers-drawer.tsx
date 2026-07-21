'use client';

/**
 * FollowersDrawer Client Component
 *
 * shadcn/ui Drawer that lists all ACCEPTED followers for a given user.
 * Triggered by clicking the "Seguidores" StatTile in ProfileStats.
 *
 * Each row shows: follower avatar, displayName (or @username), link to /u/[username].
 * Data is fetched via getFollowersData inside a server action call on open.
 *
 * Prop types defined in features/user-profile/types/ — never inline.
 */

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Button } from '@/features/global/components/button/button';
import type { FollowUserEntry, StatsDrawerProps } from '@/features/user-profile/types';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/features/shadcn/components/ui/drawer';
import { getFollowersAction } from '@/features/user-profile/actions/get-followers.action';

// ---------------------------------------------------------------------------
// FollowersDrawer
// ---------------------------------------------------------------------------

export function FollowersDrawer({ userId, open, onOpenChange }: StatsDrawerProps) {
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
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Seguidores</DrawerTitle>
        </DrawerHeader>
        <div className="px-4 pb-6">
          {isPending ? (
            <p className="text-sm text-muted-foreground text-center py-6">Cargando…</p>
          ) : followers.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              Aún no hay seguidores.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {followers.map((follower) => (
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
                      <p className="text-sm font-medium truncate">{follower.displayName}</p>
                    )}
                    <p className="text-xs text-muted-foreground truncate">@{follower.username}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <DrawerClose asChild>
            <Button variant="outline" className="w-full mt-4">
              Cerrar
            </Button>
          </DrawerClose>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

'use client';

/**
 * FollowingDrawer Client Component
 *
 * shadcn/ui Drawer that lists all ACCEPTED following relationships for a user.
 * Triggered by clicking the "Siguiendo" StatTile in ProfileStats.
 *
 * Each row shows: followed user avatar, displayName (or @username), link to /u/[username].
 * Data is fetched via getFollowingAction on open.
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
import { getFollowingAction } from '@/features/user-profile/actions/get-following.action';

// ---------------------------------------------------------------------------
// FollowingDrawer
// ---------------------------------------------------------------------------

export function FollowingDrawer({ userId, open, onOpenChange }: StatsDrawerProps) {
  const [following, setFollowing] = useState<FollowUserEntry[]>([]);
  const [isPending, startTransition] = useTransition();

  // Fetch following when the drawer opens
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
          <DrawerTitle>Siguiendo</DrawerTitle>
        </DrawerHeader>
        <div className="px-4 pb-6">
          {isPending ? (
            <p className="text-sm text-muted-foreground text-center py-6">Cargando…</p>
          ) : following.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              Aún no sigue a nadie.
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
              Cerrar
            </Button>
          </DrawerClose>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

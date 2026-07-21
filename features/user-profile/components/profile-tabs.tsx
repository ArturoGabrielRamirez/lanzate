'use client';

/**
 * ProfileTabs Client Component
 *
 * Renders three content tabs for the public user profile:
 *
 * Tab 1 — "Actividad":
 *   - Fetches activity logs via getPublicActivityLogsAction on mount.
 *   - Owner sees all entries (visibilityScope='owner').
 *   - Non-owner sees only social/purchase types (visibilityScope='public').
 *   - If showActivity === false and not owner, shows a locked placeholder.
 *   - Renders entries using ActivityLogCardDefault.
 *
 * Tab 2 — "Me gusta":
 *   - Fetches liked products via getLikedProductsAction on mount.
 *   - If showLikedProducts === false and not owner, shows a locked placeholder.
 *   - Each product card links to the storefront product page.
 *
 * Tab 3 — "Comentarios":
 *   - "Próximamente" placeholder only — no data fetching.
 *
 * Prop types defined in features/user-profile/types/ — never inline.
 */

import { Clock, Heart, Lock, MessageSquare } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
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

// ---------------------------------------------------------------------------
// ProfileActivityTab
//
// Inner component for the Actividad tab.
// Fetches activity on mount; shows placeholder when the owner has hidden it.
// ---------------------------------------------------------------------------

function ProfileActivityTab({ userId, isOwner, showActivity }: ProfileActivityTabProps) {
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, visibilityScope, canSeeActivity]);

  // ── Visibility gated ──────────────────────────────────────────────────────
  if (!canSeeActivity) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10">
          <Lock className="h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground text-center">
            Este usuario ha ocultado su actividad.
          </p>
        </CardContent>
      </Card>
    );
  }

  // ── Loading skeleton ───────────────────────────────────────────────────────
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

  // ── Empty state ───────────────────────────────────────────────────────────
  if (loaded && entries.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10">
          <Clock className="h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground text-center">
            Aún no hay actividad registrada.
          </p>
        </CardContent>
      </Card>
    );
  }

  // ── Activity entries ──────────────────────────────────────────────────────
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

// ---------------------------------------------------------------------------
// ProfileLikesTab
//
// Inner component for the "Me gusta" tab.
// Fetches liked products on mount; shows placeholder when hidden.
// ---------------------------------------------------------------------------

function ProfileLikesTab({ userId, isOwner, showLikedProducts }: ProfileLikesTabProps) {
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, canSeeItems]);

  // ── Visibility gated ──────────────────────────────────────────────────────
  if (!canSeeItems) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10">
          <Lock className="h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground text-center">
            Este usuario ha ocultado los productos que le gustan.
          </p>
        </CardContent>
      </Card>
    );
  }

  // ── Loading skeleton ───────────────────────────────────────────────────────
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

  // ── Empty state ───────────────────────────────────────────────────────────
  if (loaded && items.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10">
          <Heart className="h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground text-center">
            Aún no hay productos marcados como favoritos.
          </p>
        </CardContent>
      </Card>
    );
  }

  // ── Liked product cards ───────────────────────────────────────────────────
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

// ---------------------------------------------------------------------------
// CommentsTabPlaceholder
//
// "Próximamente" placeholder — no data fetching, no implementation.
// ---------------------------------------------------------------------------

function CommentsTabPlaceholder() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <MessageSquare className="h-5 w-5 text-muted-foreground" aria-hidden />
          Comentarios
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-3 py-6">
        <p className="text-sm text-muted-foreground text-center">
          Próximamente podrás ver los comentarios de este usuario en productos.
        </p>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// ProfileTabs
// ---------------------------------------------------------------------------

export function ProfileTabs({
  userId,
  isOwner,
  showActivity,
  showLikedProducts,
}: ProfileTabsProps) {
  return (
    <Tabs defaultValue="activity" className="w-full">
      <TabsList className="w-full justify-start">
        <TabsTrigger value="activity">Actividad</TabsTrigger>
        <TabsTrigger value="likes">Me gusta</TabsTrigger>
        <TabsTrigger value="comments">Comentarios</TabsTrigger>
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

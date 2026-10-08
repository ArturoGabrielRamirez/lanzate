'use client';

/**
 * Stores Grid Component
 *
 * Grid container that displays StoreCard components with optional NewStoreCard.
 * Handles empty state with FirstStoreCTA.
 * Passes the role discriminant from UserStoreItem to each StoreCard so that
 * stores the user works at (role: 'EMPLOYEE') render with an "Empleado" badge.
 *
 * @example
 * ```tsx
 * <StoresGrid stores={stores} accountType="FREE" totalCount={5} />
 * ```
 */

import { NaviChatCard } from '@/features/ai-assistant/components/lanzatito-chat-card/navi-chat-card';
import { useKeyboardShortcuts } from '@/features/global/hooks/use-keyboard-shortcuts';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { cn } from '@/features/shadcn/utils/cn';
import { FirstStoreCTA } from '@/features/stores/components/first-store-cta';
import { NewStoreCard } from '@/features/stores/components/new-store-card';
import { StoreCard } from '@/features/stores/components/store-card';
import { DEFAULT_ANIMATION_DELAY } from '@/features/stores/constants/stores-grid.constants';
import type { StoresGridProps } from '@/features/stores/types';
import { useRouter } from '@/i18n/navigation';

export function StoresGrid({
  stores,
  accountType,
  totalCount,
  animationDelay = DEFAULT_ANIMATION_DELAY,
  showNewStoreCard = true,
  mobileLimit,
  showNaviCard = false,
  lanzatitoStoreId = null,
  lanzatitoStoreSubdomain = '',
  lanzatitoUserId = '',
}: StoresGridProps) {
  const hasStores = stores.length > 0;
  const isMobile = useIsMobile();
  const router = useRouter();

  const visibleStores = (isMobile && mobileLimit)
    ? stores.slice(0, mobileLimit)
    : stores;
  const showNewCard = showNewStoreCard && (
    (isMobile && mobileLimit)
      ? visibleStores.length < mobileLimit
      : true
  );

  // Only count OWNER stores for the plan limit — employee stores don't consume
  // the user's own store quota
  const ownedCount = stores.filter(s => s.role === 'OWNER').length;

  // Keyboard navigation shortcuts for the first 5 stores (Dashboard)
  useKeyboardShortcuts({
    isInDashboard: true,
    onSelectStore: (index) => {
      const targetStore = stores[index - 1]; // 1-index back to 0-index
      if (targetStore) {
        router.push(`/stores/${targetStore.subdomain}`);
      }
    }
  });

  return (
    <div
      className={cn(
        'grid gap-4 grid-cols-2 lg:grid-cols-3',
        !hasStores && 'flex-1 min-h-0'
      )}
      style={!isMobile ? { gridAutoRows: 'minmax(250px, auto)' } : undefined}
    >
      {/* Store Cards */}
      {visibleStores.map((store, index) => (
        <StoreCard
          key={store.id}
          store={store}
          index={index}
          animationDelay={animationDelay}
          role={store.role}
        />
      ))}

      {/* New Store Card - Only show if user has existing stores */}
      {hasStores && showNewCard && (
        <NewStoreCard
          currentStoreCount={ownedCount}
          accountType={accountType}
          index={stores.length}
          animationDelay={animationDelay}
        />
      )}

      {/* Lanzatito Chat Card — pinned to col 3 row 1 on desktop so it never
          gets pushed out of position by additional store cards. Spans 2 rows
          when a second grid row exists, filling the full column height. */}
      {hasStores && showNaviCard && (
        <NaviChatCard
          index={stores.length + (showNewCard ? 1 : 0)}
          animationDelay={animationDelay}
          storeId={lanzatitoStoreId}
          storeSubdomain={lanzatitoStoreSubdomain}
          userId={lanzatitoUserId}
          planType={accountType}
          className="lg:col-start-3 lg:row-start-1"
        />
      )}

      {/* First Store CTA - Only show if no stores */}
      {!hasStores && (
        <FirstStoreCTA currentStoreCount={0} accountType={accountType} />
      )}
    </div>
  );
}

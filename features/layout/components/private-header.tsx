/**
 * PrivateHeader Component (Server Component)
 *
 * Navigation header for authenticated private routes.
 * This is a server component that composes the client-side
 * navigation (PrivateHeaderNav).
 *
 * The PrivateHeaderNav is absolutely positioned so that page banners
 * (StoreHeaderBar, ProfileHeaderBar) can extend behind the nav bar.
 */

import { PrivateHeaderNav } from '@/features/layout/components/private-header-nav';

export async function PrivateHeader() {
  return (
    <header className="sticky top-0 z-50 bg-background/20 backdrop-blur-sm">
      <PrivateHeaderNav />
    </header>
  );
}

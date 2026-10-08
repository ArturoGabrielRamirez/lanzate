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
import { PrivateHeaderShell } from '@/features/layout/components/private-header-shell';

export async function PrivateHeader() {
  return (
    <PrivateHeaderShell>
      <PrivateHeaderNav />
    </PrivateHeaderShell>
  );
}

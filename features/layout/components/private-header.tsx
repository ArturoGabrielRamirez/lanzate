/**
 * PrivateHeader Component (Server Component)
 *
 * Navigation header for authenticated private routes.
 * This is a server component that composes the client-side
 * navigation (PrivateHeaderNav).
 *
 * The PrivateHeaderNav is absolutely positioned on top of the
 * StoreHeaderBar/ProfileHeaderBar so the banner extends behind the nav bar.
 */

import { headers } from 'next/headers';
import { Suspense } from 'react';

import { PrivateHeaderNav } from '@/features/layout/components/private-header-nav';
import { ProfileHeaderWrapper } from '@/features/layout/components/profile-header-wrapper';
import { ProfileHeaderBar, ProfileHeaderSkeleton } from '@/features/profile/components';

export async function PrivateHeader() {
  const headersList = await headers();
  const pathname = headersList.get('x-pathname') ?? '';
  // pathname = /es/stores/lodemauri → parts = ['', 'es', 'stores', 'lodemauri']
  const parts = pathname.split('/');
  const subdomain = parts[2] === 'stores' && parts[3] ? parts[3] : null;
  console.log('[PrivateHeader] x-pathname:', pathname, '→ subdomain:', subdomain);

  return (
    <header className="sticky top-0 z-50">
      <div className="relative min-h-16">
        <ProfileHeaderWrapper>
          <Suspense fallback={<ProfileHeaderSkeleton />}>
            <ProfileHeaderBar />
          </Suspense>
        </ProfileHeaderWrapper>
        <div className="absolute inset-x-0 top-0">
          <PrivateHeaderNav />
        </div>
      </div>
    </header>
  );
}

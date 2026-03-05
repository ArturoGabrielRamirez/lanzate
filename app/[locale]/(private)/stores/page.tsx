import { Suspense } from 'react';

import { Container } from '@/features/global/components/container';
import { StoresListContainer } from '@/features/stores/components/stores-list-container';
import { StoresListSkeleton } from '@/features/stores/components/stores-list-skeleton';

/**
 * Stores List Page
 *
 * Displays all stores owned by the authenticated user.
 * Uses Suspense for loading state with skeleton fallback.
 */
export default async function StoresPage() {
  // Auth is handled by the parent layout

  return (
    <Container className="flex-1">
      <Suspense fallback={<StoresListSkeleton />}>
        <StoresListContainer />
      </Suspense>
    </Container>
  );
}

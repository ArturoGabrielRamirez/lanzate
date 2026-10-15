import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { BlueprintFrame } from '@/features/landing/components/industrial/blueprint-frame';
import { StoresListContainer } from '@/features/stores/components/stores-list-container';
import { StoresListKeyboardShortcutsProvider } from '@/features/stores/components/stores-list-keyboard-shortcuts-provider';
import { StoresListSkeleton } from '@/features/stores/components/stores-list-skeleton';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.meta.stores');
  return {
    title: t('title'),
    description: t('description'),
  };
}

/**
 * Stores List Page
 *
 * Displays all stores owned by the authenticated user.
 * Uses Suspense for loading state with skeleton fallback.
 */
export default async function StoresPage() {
  // Auth is handled by the parent layout
  const t = await getTranslations('store.storesList');

  return (
    <BlueprintFrame tag={t('title')} rev="REV. A" wide fillHeight fixedPadding>
      <div className="flex flex-1 flex-col px-4 py-4">
        <StoresListKeyboardShortcutsProvider />
        <Suspense fallback={<StoresListSkeleton />}>
          <StoresListContainer />
        </Suspense>
      </div>
    </BlueprintFrame>
  );
}

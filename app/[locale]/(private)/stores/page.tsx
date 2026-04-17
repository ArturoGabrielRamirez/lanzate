import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { Container } from '@/features/global/components/container';
import { StoresListContainer } from '@/features/stores/components/stores-list-container';
import { StoresListSkeleton } from '@/features/stores/components/stores-list-skeleton';
import { StoresListKeyboardShortcutsProvider } from '@/features/stores/components/stores-list-keyboard-shortcuts-provider';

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

  return (
    <Container className="flex-1">
      <StoresListKeyboardShortcutsProvider />
      <Suspense fallback={<StoresListSkeleton />}>
        <StoresListContainer />
      </Suspense>
    </Container>
  );
}

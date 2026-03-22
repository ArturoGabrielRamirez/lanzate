import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { getStoreBySubdomainAction } from '@/features/stores/actions/get-store-by-subdomain.action';
import { DeleteStoreButton } from '@/features/stores/components/delete-store-button';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.settings.danger');

  return {
    title: t('title'),
    description: t('description'),
  };
}

/**
 * Store Danger Settings Page
 *
 * Displays irreversible store management actions.
 * Currently provides the ability to permanently delete the store.
 * Auth is handled by the parent layout.
 */
export default async function StoreDangerPage({ params }: StorefrontPageProps) {
  const { subdomain } = await params;
  const t = await getTranslations('store.settings.danger');

  const result = await getStoreBySubdomainAction(subdomain);

  if (result.hasError || !result.payload) {
    redirect('/stores');
  }

  const store = result.payload;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-destructive">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
      </div>

      <div className="rounded-lg border border-destructive/40 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-base font-semibold">{t('deleteStore.title')}</h2>
            <p className="text-sm text-muted-foreground">{t('deleteStore.description')}</p>
          </div>
          <div className="shrink-0">
            <DeleteStoreButton store={store} />
          </div>
        </div>
      </div>
    </div>
  );
}

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { MpAccountBalanceFetcher } from '@/features/marketplace/components/mp-account-balance-fetcher';
import { MpAccountBalanceSkeleton } from '@/features/marketplace/components/mp-account-balance-skeleton';
import { MpRecentPaymentsFetcher } from '@/features/marketplace/components/mp-recent-payments-fetcher';
import { MpRecentPaymentsSkeleton } from '@/features/marketplace/components/mp-recent-payments-skeleton';
import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.marketplace.accountDashboard');
  return { title: t('title') };
}

export default async function MpAccountPage({ params }: StorefrontPageProps) {
  const { subdomain, locale } = await params;
  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext) notFound();
  if (accessContext.store.deletedAt) notFound();
  if (!accessContext.isOwner) {
    return <StoreAccessDenied storeName={accessContext.store.name} backHref={`/${locale}/stores/${subdomain}`} />;
  }

  const storeId = accessContext.store.id;

  const connection = await getStoreMpConnectionData(storeId);
  const isConnected = connection?.status === 'CONNECTED';

  const t = await getTranslations('store.marketplace.accountDashboard');
  const paymentsHref = `/${locale}/stores/${subdomain}/settings/payments`;

  return (
    <div className="flex flex-col gap-6">
      <Button asChild variant="link" size="sm" className="self-start">
        <Link href={paymentsHref}>
          <ArrowLeft />
          {t('backToPayments')}
        </Link>
      </Button>
      <Title as="h1" size="sm">{t('title')}</Title>
      {!isConnected && (
        <BaseSurface variant="warning" padding="sm" className="flex flex-col items-start gap-2">
          <Text size="sm">{t('notConnected')}</Text>
          <Button asChild variant="link" size="sm">
            <Link href={paymentsHref}>{t('goToPayments')}</Link>
          </Button>
        </BaseSurface>
      )}
      {isConnected && (
        <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-6 items-start">
          <div>
            <Suspense fallback={<MpAccountBalanceSkeleton />}>
              <MpAccountBalanceFetcher storeId={storeId} />
            </Suspense>
          </div>
          <div>
            <Suspense fallback={<MpRecentPaymentsSkeleton />}>
              <MpRecentPaymentsFetcher storeId={storeId} />
            </Suspense>
          </div>
        </div>
      )}
    </div>
  );
}

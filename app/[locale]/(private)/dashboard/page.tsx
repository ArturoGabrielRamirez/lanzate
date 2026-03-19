import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { getDashboardDataAction } from '@/features/dashboard/actions';
import { DashboardHeader } from '@/features/dashboard/components/dashboard-header';
import { SectionHeader } from '@/features/dashboard/components/section-header';
import { StoreStatsContainer } from '@/features/dashboard/components/store-stats-container';
import { StoreStatsSkeleton } from '@/features/dashboard/components/store-stats-skeleton';
import { Container } from '@/features/global/components/container';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('dashboard.meta');
  return {
    title: t('title'),
    description: t('description'),
  };
}

/**
 * Protected Dashboard Page
 *
 * This is the main dashboard page that requires authentication.
 * It demonstrates:
 * - Supabase authentication check (Server Component)
 * - Server Actions and data layer pattern for fetching user data
 * - Personalized greeting with user information
 * - Store statistics from database
 * - Protected route pattern with redirect
 *
 * Architecture:
 * - Uses Server Actions (getDashboardDataAction)
 * - Follows action -> data layer pattern
 * - Handles authentication at the page level
 *
 * Design features:
 * - Warm beige/pink background for light theme
 * - Card-based layout matching general-dashboard-after-login.png
 * - Responsive design (mobile, tablet, desktop)
 * - Logout functionality
 */
export default async function DashboardPage() {
  // Auth is handled by the parent layout
  const t = await getTranslations('dashboard');

  // Fetch dashboard data using Server Action
  const result = await getDashboardDataAction();

  // Handle error case
  if (result.hasError || !result.payload) {
    return (
      <div className="min-h-screen">
        <main className="mx-auto max-w-7xl px-6 py-8 md:px-12 lg:px-16">
          <div className="rounded-lg border border-destructive bg-destructive/10 p-6 text-center">
            <h2 className="text-lg font-semibold text-destructive">
              {t('errors.loadingError')}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">{result.message}</p>
          </div>
        </main>
      </div>
    );
  }

  // Extract data from response
  const { userName, userEmail } = result.payload;

  return (
    <Container innerClassName="lg:py-8">
        {/* Dashboard Header with personalized greeting */}
        <DashboardHeader userName={userName} userEmail={userEmail} />

        {/* Store Statistics - Autonomous with Suspense */}
        <section className="lg:mt-8">
          <Suspense fallback={<StoreStatsSkeleton />}>
            <StoreStatsContainer />
          </Suspense>
        </section>

        {/* Activity Feed Section - Empty State */}
        <section className="mt-8">
          <SectionHeader title={t('sectionHeader.feedTitle')} />
          <div className="rounded-lg border border-border bg-card p-12 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <svg
                className="h-8 w-8 text-muted-foreground"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                />
              </svg>
            </div>
            <h3 className="mb-2 text-lg font-medium text-foreground">{t('sectionHeader.noActivity')}</h3>
            <p className="text-sm text-muted-foreground">
              {t('sectionHeader.feedDescription')}
            </p>
          </div>
        </section>
    </Container>
  );
}

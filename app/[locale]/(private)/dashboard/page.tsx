/* import { GalleryVerticalEnd } from "lucide-react"; */
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { getDashboardDataAction } from "@/features/dashboard/actions";
import { DashboardHeader } from "@/features/dashboard/components/dashboard-header";
/* import { SectionHeader } from "@/features/dashboard/components/section-header"; */
import { StoreStatsContainer } from "@/features/dashboard/components/store-stats-container";
import { StoreStatsSkeleton } from "@/features/dashboard/components/store-stats-skeleton";
/* import { BaseSurface } from "@/features/global/components/base-surface/base-surface"; */
import { Container } from "@/features/global/components/container";
/* import { Item } from "@/features/global/components/item/item"; */

import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("dashboard.meta");
  return {
    title: t("title"),
    description: t("description"),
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
  const t = await getTranslations("dashboard");

  // Fetch dashboard data using Server Action
  const result = await getDashboardDataAction();

  // Handle error case
  if (result.hasError || !result.payload) {
    return (
      <div className="min-h-screen">
        <main className="mx-auto max-w-7xl px-6 py-8 md:px-12 lg:px-16">
          <div className="rounded-lg border border-destructive bg-destructive/10 p-6 text-center">
            <h2 className="text-lg font-semibold text-destructive">
              {t("errors.loadingError")}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {result.message}
            </p>
          </div>
        </main>
      </div>
    );
  }

  // Extract data from response
  const { userName, userEmail, isNewUser } = result.payload;

  return (
    <Container
      className="flex flex-col flex-1"
      innerClassName="lg:py-8 flex flex-col gap-2 lg:gap-6 flex-1 min-h-0"
    >
      {/* Dashboard Header with personalized greeting */}
      <DashboardHeader userName={userName} userEmail={userEmail} isNewUser={isNewUser} />

      {/* Store Statistics - Autonomous with Suspense */}
      <section className="flex flex-col flex-1 min-h-0">
        <Suspense fallback={<StoreStatsSkeleton />}>
          <StoreStatsContainer />
        </Suspense>
      </section>

      {/* Activity Feed Section - Empty State */}
      {/* <section>
        <SectionHeader title={t("sectionHeader.feedTitle")} />
        <BaseSurface className="group" grainy>
          <Item
            rounded="md"
            layout="vertical"
            variant="ghost"
            icon={<GalleryVerticalEnd />}
            iconSize="2xl"
            iconVariant="outline"
            size="lg"
            label={t("sectionHeader.noActivity")}
            description={t("sectionHeader.feedDescription")}
            className="opacity-50 group-hover:opacity-100"
          />
        </BaseSurface>
      </section> */}
    </Container>
  );
}

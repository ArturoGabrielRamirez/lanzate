import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { getDashboardDataAction } from "@/features/dashboard/actions";
import { DashboardBuyingPlaceholder } from "@/features/dashboard/components/dashboard-buying-placeholder";
import { DashboardHeader } from "@/features/dashboard/components/dashboard-header";
import { DashboardModeContent } from "@/features/dashboard/components/dashboard-mode-content";
import { DashboardModeToggle } from "@/features/dashboard/components/dashboard-mode-toggle";
import { DashboardQuickTips } from "@/features/dashboard/components/dashboard-quick-tips";
import { StoreStatsContainer } from "@/features/dashboard/components/store-stats-container";
import { StoreStatsSkeleton } from "@/features/dashboard/components/store-stats-skeleton";
import { DashboardModeProvider } from "@/features/dashboard/providers/dashboard-mode-provider";
import { BlueprintFrame } from "@/features/landing/components/industrial/blueprint-frame";
import { MpReauthAlertBanner } from "@/features/marketplace/components/mp-reauth-alert-banner";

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

  // Tag/rev reuse DashboardHeader's own data instead of duplicating copy:
  // the greeting formula becomes the sheet tag, and the mode toggle (instead
  // of a static revision string) becomes the rev slot. DashboardHeader itself
  // is hidden below (not deleted) now that this covers the same ground.
  const tag = t("header.greeting", { name: userName || userEmail });

  return (
    <DashboardModeProvider>
      <BlueprintFrame tag={tag} rev={<DashboardModeToggle />} wide fillHeight fixedPadding>
        <div className="flex flex-col gap-6 px-4 lg:py-2">
          {false && (
            <DashboardHeader userName={userName} userEmail={userEmail} isNewUser={isNewUser} />
          )}

          <DashboardModeContent
            sellingContent={
              <>
                {/* MercadoPago reauth alert — shown when any owned store has NEEDS_REAUTH */}
                <Suspense fallback={null}>
                  <MpReauthAlertBanner />
                </Suspense>

                {/* Store Statistics - Autonomous with Suspense */}
                <section className="flex flex-col">
                  <Suspense fallback={<StoreStatsSkeleton />}>
                    <StoreStatsContainer />
                  </Suspense>
                </section>

                {/* Quick Tips */}
                {/* <DashboardQuickTips /> */}
              </>
            }
            buyingContent={
              <>
                <DashboardBuyingPlaceholder />
              </>
            }
          />
        </div>
      </BlueprintFrame>
      <DashboardQuickTips />
    </DashboardModeProvider>
  );
}

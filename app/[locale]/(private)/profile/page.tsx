import { type Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { getCurrentUserAction } from "@/features/auth/actions/get-current-user.action";
import { getUserSubscriptionStatusAction } from "@/features/billing/actions";
import { MembershipSummaryCard } from "@/features/billing/components/membership-summary-card";
import { Text } from "@/features/global/components/typography/text/text";
import { PublicProfileSettingsSection } from "@/features/user-profile/components/public-profile-settings-section";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.profile.page");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function ProfilePage() {
  const tBilling = await getTranslations("billing.membership");
  const tProfile = await getTranslations("auth.profile.page");

  const userResult = await getCurrentUserAction();
  const subscriptionResult = await getUserSubscriptionStatusAction();

  if (userResult.hasError || !userResult.payload?.user) {
    return (
      <div className="rounded-lg border border-destructive bg-destructive/10 p-6 text-center">
        <h2 className="text-lg font-semibold text-destructive">
          {tProfile('errorLoading')}
        </h2>
        <Text size="xs" className="mt-2">
          {userResult.message || tProfile('errorLoadingDesc')}
        </Text>
      </div>
    );
  }

  const { user } = userResult.payload;

  return (
    <div className="space-y-6 pt-2">
      {/* ── Public Profile Section ────────────────────────────────────────── */}
      <PublicProfileSettingsSection
        initialDisplayName={user.displayName}
        initialUsername={user.username}
        initialProfileBio={user.profileBio}
        initialLocation={user.location}
        initialProfileIsPublic={user.profileIsPublic}
        initialShowActivity={user.showActivity}
        initialShowLocation={user.showLocation}
        initialShowLikedProducts={user.showLikedProducts}
        initialShowComments={user.showComments}
      />

      {/* ── My Plan Section ───────────────────────────────────────────────── */}
      {subscriptionResult.hasError ? (
        <div className="rounded-lg border border-destructive bg-destructive/10 p-6 text-center">
          <h3 className="text-lg font-semibold text-destructive">
            {tProfile('errorLoadingMembership')}
          </h3>
          <Text size="xs" className="mt-2">
            {tBilling("error")}
          </Text>
        </div>
      ) : subscriptionResult.payload ? (
        <MembershipSummaryCard subscriptionStatus={subscriptionResult.payload} />
      ) : (
        <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
          <Text size="inherit" tone="muted">{tBilling("loading")}</Text>
        </div>
      )}
    </div>
  );
}

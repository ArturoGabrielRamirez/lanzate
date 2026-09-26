import { ArrowRight } from "lucide-react";
import { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { getCurrentUserAction } from "@/features/auth/actions/get-current-user.action";
import { EditProfileDialog } from "@/features/auth/components/edit-profile-dialog";
import { getUserSubscriptionStatusAction } from "@/features/billing/actions";
import { MembershipSummaryCard } from "@/features/billing/components";
import { PublicProfileSettingsSection } from "@/features/user-profile/components";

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
        <p className="mt-2 text-sm text-muted-foreground">
          {userResult.message || tProfile('errorLoadingDesc')}
        </p>
      </div>
    );
  }

  const { user } = userResult.payload;

  return (
    <div className="space-y-6">
      {/* ── Mis pedidos quick link ───────────────────────────────────────── */}
      <Link
        href="/profile/my-orders"
        className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:bg-accent/50"
      >
        <span className="text-sm font-medium">{tProfile('myOrdersLink')}</span>
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
      </Link>

      <div className="flex flex-col gap-4">
        <div className="flex justify-between border-b border-border pb-3">
          <span className="text-sm font-medium text-muted-foreground">
            {tProfile('emailLabel')}
          </span>
          <span className="text-sm text-foreground">
            {user.email}
          </span>
        </div>
        <div className="flex justify-between border-b border-border pb-3">
          <span className="text-sm font-medium text-muted-foreground">
            {tProfile('userIdLabel')}
          </span>
          <span className="text-sm text-foreground font-mono">
            {user.id}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-sm font-medium text-muted-foreground">
            {tProfile('accountCreatedLabel')}
          </span>
          <span className="text-sm text-foreground">
            {new Date(user.createdAt).toLocaleDateString()}
          </span>
        </div>
        <EditProfileDialog email={user.email} />
      </div>

      {subscriptionResult.hasError ? (
        <div className="rounded-lg border border-destructive bg-destructive/10 p-6 text-center">
          <h3 className="text-lg font-semibold text-destructive">
            {tProfile('errorLoadingMembership')}
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">
            {tBilling("error")}
          </p>
        </div>
      ) : subscriptionResult.payload ? (
        <MembershipSummaryCard
          subscriptionStatus={subscriptionResult.payload}
          className="rounded-lg border border-border bg-card shadow-sm"
        />
      ) : (
        <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
          <p className="text-muted-foreground">{tBilling("loading")}</p>
        </div>
      )}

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
    </div>
  );
}

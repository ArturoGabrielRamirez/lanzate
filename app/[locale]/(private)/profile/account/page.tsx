import { type Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { getCurrentUserAction } from "@/features/auth/actions/get-current-user.action";
import { AccountDetailsSection } from "@/features/auth/components/account-details-section";
import { ConnectedAccountsContent } from "@/features/auth/components/ConnectedAccountsContent";
import { Text } from "@/features/global/components/typography/text/text";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.accountDetails");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function ProfileAccountPage() {
  const tProfile = await getTranslations("auth.profile.page");

  const userResult = await getCurrentUserAction();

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

  const { user, authUser } = userResult.payload;

  return (
    <div className="space-y-6 pt-2">
      <AccountDetailsSection
        email={user.email}
        emailVerified={Boolean(authUser.email_confirmed_at)}
        userId={user.id}
        createdAt={user.createdAt}
        lastSignInAt={authUser.last_sign_in_at ?? null}
      />

      <Suspense>
        <ConnectedAccountsContent />
      </Suspense>
    </div>
  );
}

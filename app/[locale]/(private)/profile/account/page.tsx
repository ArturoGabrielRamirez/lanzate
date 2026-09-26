import { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { getCurrentUserAction } from "@/features/auth/actions/get-current-user.action";
import { EditProfileDialog } from "@/features/auth/components/edit-profile-dialog";
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.profile.page");
  return {
    title: t("header.title"),
    description: t("header.description"),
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
        <p className="mt-2 text-sm text-muted-foreground">
          {userResult.message || tProfile('errorLoadingDesc')}
        </p>
      </div>
    );
  }

  const { user } = userResult.payload;

  return (
    <BaseCard variant="default" rounded="md" size="lg" divided>
      <BaseCardHeader title={tProfile('header.title')} description={tProfile('header.description')} />

      <BaseCardContent className="space-y-4">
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
      </BaseCardContent>

      <BaseCardFooter align="end">
        <EditProfileDialog email={user.email} />
      </BaseCardFooter>
    </BaseCard>
  );
}

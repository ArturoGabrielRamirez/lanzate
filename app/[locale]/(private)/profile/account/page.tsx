import { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { getCurrentUserAction } from "@/features/auth/actions/get-current-user.action";
import { EditProfileDialog } from "@/features/auth/components/edit-profile-dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/features/shadcn/components/ui/card";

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
    <Card className="rounded-lg border border-border bg-card shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg">{tProfile('header.title')}</CardTitle>
        <CardDescription>{tProfile('header.description')}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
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
      </CardContent>

      <CardFooter className="justify-end border-t border-border">
        <EditProfileDialog email={user.email} />
      </CardFooter>
    </Card>
  );
}

import { MailIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { ResendConfirmationForm } from "@/features/auth/components/ResendConfirmationForm";
import { Button } from "@/features/global/components/button/button";
import { StatusPageShell } from "@/features/landing/components/industrial/status-page-shell";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/features/shadcn/components/ui/card";
import { Link } from "@/i18n/navigation";

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.signup.confirmation.page');
  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  };
}

/**
 * SignupConfirmationPage - Email Confirmation Pending Page
 *
 * A server component that displays a confirmation message after a user has
 * successfully signed up. This page informs users to check their email and
 * click the confirmation link before they can log in.
 *
 * Security Note:
 * - This page is shown after any successful signup submission
 * - The user must confirm their email before they can log in
 *
 * Route: /[locale]/signup/confirmation
 * Protection: Public route
 */
export default async function SignupConfirmationPage() {
  const t = await getTranslations("auth.signup.confirmation")
  const tNav = await getTranslations("nav")

  const pageTitle = t("title");

  return (
    <StatusPageShell tag={`LANZATE — ${pageTitle.toUpperCase()}`} eyebrow={`01 / ${pageTitle}`}>
      <Card className="w-full rounded-none border-border shadow-none">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
            <MailIcon className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl">{t("title")}</CardTitle>
          <CardDescription className="text-base">
            {t("description")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          <p className="text-sm text-muted-foreground">{t("instructions")}</p>
          <div className="bg-muted/50 p-4 rounded-none flex flex-col gap-3">
            <div>
              <p className="text-sm font-medium">{t("note.title")}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {t("note.message")}
              </p>
            </div>
            <ResendConfirmationForm />
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <Button asChild className="w-full rounded-sm">
            <Link href="/login">{t("actions.backToLogin")}</Link>
          </Button>
          <div className="flex gap-2 items-center justify-center w-full">
            <span className="text-sm text-muted-foreground">
              {t("links.needHelp")}
            </span>
            <span
              className="text-sm font-medium text-muted-foreground/50 cursor-not-allowed"
              title={tNav("comingSoon")}
            >
              {t("links.helpLink")}
            </span>
          </div>
        </CardFooter>
      </Card>
    </StatusPageShell>
  );
}

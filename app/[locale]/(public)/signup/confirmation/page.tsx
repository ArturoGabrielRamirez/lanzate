import { MailIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { ResendConfirmationForm } from "@/features/auth/components/ResendConfirmationForm";
import { Button } from "@/features/global/components/button/button";
import { Container } from "@/features/global/components/container";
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
 * Features:
 * - Simple, centered confirmation message
 * - Mail icon for visual feedback
 * - Clear instructions to check email
 * - Link to return to login page
 * - Responsive design
 * - Internationalized content using next-intl
 *
 * Security Note:
 * - This page is shown after any successful signup submission
 * - The user must confirm their email before they can log in
 *
 * Flow:
 * 1. User completes signup on /signup page
 * 2. Form is submitted successfully
 * 3. User is redirected to this confirmation page
 * 4. User checks their email for confirmation link
 * 5. User clicks the confirmation link, then logs in
 *
 * Route: /[locale]/signup/confirmation
 * Protection: Public route
 *
 * @example
 * Access via: /en/signup/confirmation or /es/signup/confirmation
 */
export default async function SignupConfirmationPage() {
  const t = await getTranslations("auth.signup.confirmation")
  const tNav = await getTranslations("nav")

  return (
    <Container innerClassName="py-8 md:py-12" className="w-full" as="section">
      <div className="flex justify-center items-center min-h-[60vh]">
        <Card className="w-full max-w-md">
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
            <div className="bg-muted/50 p-4 rounded-md flex flex-col gap-3">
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
            <Button asChild className="w-full">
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
      </div>
    </Container>
  );
}

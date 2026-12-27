import { MailIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { ResendConfirmationForm } from "@/features/auth/components/ResendConfirmationForm";
import { BaseCard, BaseCardContent, BaseCardFooter } from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { StatusPageShell } from "@/features/landing/components/industrial/status-page-shell";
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
      <BaseCard variant="default" rounded="none" className="w-full">
        <BaseCardContent className="space-y-4 text-center">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
            <MailIcon className="h-8 w-8 text-primary" />
          </div>
          <Title as="h1" size="md">{t("title")}</Title>
          <p className="text-base text-muted-foreground">{t("description")}</p>
          <Text size="xs">{t("instructions")}</Text>
          <div className="bg-muted/50 p-4 rounded-none flex flex-col gap-3">
            <div>
              <Text size="xs" tone="inherit" weight="medium">{t("note.title")}</Text>
              <Text size="caption" className="mt-1">
                {t("note.message")}
              </Text>
            </div>
            <ResendConfirmationForm />
          </div>
        </BaseCardContent>
        <BaseCardFooter align="center" className="flex-col">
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
        </BaseCardFooter>
      </BaseCard>
    </StatusPageShell>
  );
}

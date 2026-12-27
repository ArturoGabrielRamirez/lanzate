import { CheckCircle2Icon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Text } from "@/features/global/components/typography/text/text";
import { StatusPageShell } from "@/features/landing/components/industrial/status-page-shell";
import { Link } from "@/i18n/navigation";

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.resetPassword.confirmation.page');
  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  };
}

/**
 * ResetPasswordConfirmationPage - Password Reset Email Sent Confirmation Page
 *
 * A server component that displays a confirmation message after a user has requested
 * a password reset link. This page informs users to check their email for further
 * instructions.
 *
 * Security Note:
 * - This page is shown regardless of whether the email exists in the system
 * - This prevents email enumeration attacks
 *
 * Route: /[locale]/reset-password/confirmation
 * Protection: Public route
 */
export default async function ResetPasswordConfirmationPage() {
  const t = await getTranslations("auth.resetPassword.confirmation")
  const tNav = await getTranslations("nav")

  const pageTitle = t("title");

  return (
    <StatusPageShell tag={`LANZATE — ${pageTitle.toUpperCase()}`} eyebrow={`01 / ${pageTitle}`}>
      <BaseCard variant="default" size="lg" className="w-full rounded-none shadow-none">
        <BaseCardHeader className="grid-cols-1 justify-items-center text-center space-y-4">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
            <CheckCircle2Icon className="h-8 w-8 text-primary" />
          </div>
          <div className="text-2xl font-semibold text-foreground">{t("title")}</div>
          <p className="text-base text-muted-foreground">{t("description")}</p>
        </BaseCardHeader>
        <BaseCardContent className="space-y-4 text-center border-t border-border">
          <Text size="xs">{t("instructions")}</Text>
          <div className="bg-muted/50 p-4 rounded-none">
            <Text size="xs" tone="inherit" weight="medium">{t("note.title")}</Text>
            <Text size="caption" className="mt-1">
              {t("note.message")}
            </Text>
          </div>
        </BaseCardContent>
        <BaseCardFooter align="start" className="flex-col items-stretch border-t border-border">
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

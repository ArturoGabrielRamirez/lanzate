import { type Metadata } from "next";
import { getTranslations } from "next-intl/server";

import resetPasswordImage from "@/features/auth/assets/reset-password-pana.svg";
import { AuthCard } from "@/features/auth/components/AuthCard";
import { PasswordResetHandler } from "@/features/auth/components/PasswordResetHandler";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { BlueprintFrame } from "@/features/landing/components/industrial/blueprint-frame";
import { Exhibit } from "@/features/landing/components/industrial/exhibit";
import { MotionScope } from "@/features/landing/components/industrial/motion-scope";
import { Reveal } from "@/features/landing/components/industrial/reveal";
import { SectionShell } from "@/features/landing/components/industrial/section-shell";
import { Link } from "@/i18n/navigation";

/**
 * generateMetadata - Server-side function for SEO metadata generation
 *
 * Generates metadata for the password reset update page using internationalized translations.
 * This helps with SEO and provides proper page titles for different locales.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.resetPasswordUpdate.page");
  return {
    title: t("title"),
    description: t("description"),
    robots: { index: false, follow: false },
  };
}

/**
 * ResetPasswordUpdatePage - Password Reset Form Page
 *
 * The PasswordResetHandler client component reads window.location.hash on mount
 * to extract the Supabase recovery tokens and establish the session before
 * rendering the PasswordResetForm.
 *
 * Route: /[locale]/reset-password/update
 * Protection: Public route (requires valid reset token in URL hash)
 */
export default async function ResetPasswordUpdatePage() {
  const t = await getTranslations("auth.resetPasswordUpdate");
  const tNav = await getTranslations("nav");

  const pageTitle = t("page.header.title");

  return (
    <div className="w-full self-stretch">
      <MotionScope>
      <BlueprintFrame tag={`LANZATE — ${pageTitle.toUpperCase()}`} rev="REV. A">
        <SectionShell id="reset-password-update" eyebrow={`01 / ${pageTitle}`} last>
          <Reveal className="max-w-xl">
            <Title size="display">
              {t("panel.title")}
            </Title>
            <Text size="inherit" tone="muted" className="mt-3">{t("panel.subtitle")}</Text>
          </Reveal>

          <div className="mt-10 grid gap-10 md:grid-cols-[1.1fr_1fr] md:items-stretch">
            {/* Left column — the figure, same row and height as the form (hidden on mobile) */}
            <Reveal delay={0.1} className="hidden h-full md:block">
              <Exhibit src={resetPasswordImage} alt={t("page.image.alt")} caption="Fig 05 — New password" className="h-full" imgClassName="max-h-full w-auto" />
            </Reveal>

            {/* Right column — the form itself */}
            <Reveal delay={0.15} className="h-full">
              <AuthCard
                heading={pageTitle}
                description={t("page.header.description")}
                className="h-full rounded-none border border-border bg-card shadow-none"
                footer={
                  <div className="w-full space-y-2 pt-2">
                    <div className="flex items-center justify-center gap-2">
                      <Text size="xs" as="span">
                        {t("page.links.rememberedPassword")}
                      </Text>
                      <Link href="/login" className="text-sm font-medium text-primary hover:underline">
                        {t("page.links.loginLink")}
                      </Link>
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      <Text size="xs" as="span">
                        {t("page.links.needHelp")}
                      </Text>
                      <span
                        className="text-sm font-medium text-muted-foreground/50 cursor-not-allowed"
                        title={tNav("comingSoon")}
                      >
                        {t("page.links.helpLink")}
                      </span>
                    </div>
                  </div>
                }
              >
                <PasswordResetHandler />
              </AuthCard>
            </Reveal>
          </div>
        </SectionShell>
      </BlueprintFrame>
      </MotionScope>
    </div>
  );
}

import { type Metadata } from "next";
import Image from "next/image";
import { getTranslations } from "next-intl/server";

import resetPasswordImage from "@/features/auth/assets/reset-password-pana.svg";
import { AuthCard, PasswordResetHandler } from "@/features/auth/components";
import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Container } from "@/features/global/components/container";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { GlowOrbs } from "@/features/landing/components/glow-orbs";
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
 * A server component that renders the layout for the password reset page.
 * The PasswordResetHandler client component reads window.location.hash on mount
 * to extract the Supabase recovery tokens and establish the session before
 * rendering the PasswordResetForm.
 *
 * Layout:
 * - Desktop: Two-column layout (form left, illustration right)
 * - Mobile: Single column (illustration hidden)
 *
 * Features:
 * - PasswordResetHandler wrapped in AuthCard for consistent styling
 * - Token extraction handled client-side by PasswordResetHandler
 * - Links to login page and help page
 * - Responsive design with mobile-first approach
 * - Internationalized content using next-intl
 *
 * Route: /[locale]/reset-password/update
 * Protection: Public route (requires valid reset token in URL hash)
 *
 * @example
 * Access via: /en/reset-password/update#access_token=...&type=recovery
 */
export default async function ResetPasswordUpdatePage() {
  const t = await getTranslations("auth.resetPasswordUpdate")
  const tNav = await getTranslations("nav")

  return (
    <div className="self-stretch w-full">
      <Container as="section" innerClassName="py-8 h-full flex flex-col" className="w-full self-stretch flex h-full grow">
        <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr] gap-8 lg:gap-12 xl:gap-16 items-stretch w-full flex-1">

          {/* Left Column — BaseSurface grainy panel (hidden on mobile) */}
          <BaseSurface
            grainy
            className="hidden md:flex h-full min-h-130 p-12 bg-card/10 backdrop-blur-2xl relative w-full dark:shadow-2xl shadow-xl"
          >
            <div className="relative h-full w-full overflow-hidden flex flex-col justify-end">
              {/* Illustration — absolute, bottom-right, gradient masked */}
              <figure
                aria-hidden="true"
                className="absolute bottom-0 right-0 mask-intersect"
              >
                <Image
                  src={resetPasswordImage}
                  alt=""
                  className="drop-shadow-md h-auto"
                  priority
                />
              </figure>

              <GlowOrbs />

              {/* Overlay text — bottom-left */}
              <div className="absolute z-10 max-w-md flex flex-col items-start bottom-0 text-white">
                <Title size="lg" className="border-none mb-0 pb-0 text-primary">
                  {t("panel.title")}
                </Title>
                <Typography variant="large" className="opacity-50">
                  {t("panel.subtitle")}
                </Typography>
              </div>
            </div>
          </BaseSurface>

          {/* Right Column — Form */}
          <div className="w-full mx-auto md:mx-0 md:justify-self-start flex items-center">
            <AuthCard
              heading={t("page.header.title")}
              description={t("page.header.description")}
              className="w-full"
              footer={
                <div className="w-full space-y-3">
                  {/* Links Section */}
                  <div className="pt-4 space-y-2">
                    <div className="flex gap-2 items-center justify-center">
                      <Text size="xs" as="span">
                        {t("page.links.rememberedPassword")}
                      </Text>
                      <Link
                        href="/login"
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        {t("page.links.loginLink")}
                      </Link>
                    </div>
                    <div className="flex gap-2 items-center justify-center">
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
                </div>
              }
            >
              <PasswordResetHandler />
            </AuthCard>
          </div>
        </div>
      </Container>
    </div>
  );
}

import { type Metadata } from "next";
import Image from "next/image";
import { getTranslations } from "next-intl/server";

import resetPasswordImage from "@/features/auth/assets/reset-password-pana.svg";
import { AuthCard, PasswordResetHandler } from "@/features/auth/components";
import { Container } from "@/features/global/components/container";
import { Text } from "@/features/global/components/typography/text/text";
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
    <Container innerClassName="py-8 md:py-12">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 xl:gap-16 items-center">
        {/* Left Column - Form Section */}
        <div className="w-full max-w-md mx-auto md:mx-0 md:justify-self-end">
          <AuthCard
            heading={t("page.header.title")}
            description={t("page.header.description")}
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

        {/* Right Column - Illustration Section (Hidden on mobile) */}
        <div className="hidden md:block w-full max-w-lg mx-auto md:mx-0 md:justify-self-start">
          <div className="relative aspect-square w-full">
            <Image
              src={resetPasswordImage}
              alt={t("page.image.alt")}
              fill
              className="object-contain drop-shadow-lg"
              priority
            />
          </div>
        </div>
      </div>
    </Container>
  );
}

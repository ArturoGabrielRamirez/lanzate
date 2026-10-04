import { type Metadata } from "next";
import Image from "next/image";
import { getTranslations } from "next-intl/server";

import signupImage from "@/features/auth/assets/signup-pana.svg";
import { AuthCard, FacebookAuthButton, GoogleAuthButton, SignupForm } from "@/features/auth/components";
import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Container } from "@/features/global/components/container";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { GlowOrbs } from "@/features/landing/components/glow-orbs";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.signup.page");
  return {
    title: t("title"),
    description: t("description"),
    robots: { index: false, follow: false },
  };
}

/**
 * Validates that the provided string is a syntactically valid email address.
 * Never trust raw URL params — validate server-side before passing to any form.
 */
function sanitizeEmailParam(email: string | undefined): string | undefined {
  if (!email) return undefined
  // Simple RFC-compliant check: local@domain.tld
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email) ? email : undefined
}

export default async function SignupPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ email?: string; redirect?: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("auth.signup");
  const tNav = await getTranslations("nav");

  // Read and validate the ?email= param — only pass to form if it is a valid email
  const resolvedSearch = await searchParams
  const rawEmail = resolvedSearch?.email
  const defaultEmail = sanitizeEmailParam(rawEmail)
  const redirectTo = resolvedSearch?.redirect?.startsWith('/') ? resolvedSearch.redirect : undefined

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
                  src={signupImage}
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
                  {/* Google OAuth Button */}
                  <div className="relative">
                    <div className="relative flex justify-center text-xs uppercase">
                      <Typography variant="muted">
                        {t("social.label")}
                      </Typography>
                    </div>
                  </div>
                  <GoogleAuthButton locale={locale} redirectTo={redirectTo} />
                  <FacebookAuthButton locale={locale} redirectTo={redirectTo} />

                  {/* Links Section */}
                  <div className="pt-4 space-y-2">
                    <div className="flex gap-2 items-center justify-center">
                      <Text size="xs" as="span">
                        {t("page.links.hasAccount")}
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
              <SignupForm defaultEmail={defaultEmail} redirectTo={redirectTo} />
            </AuthCard>
          </div>
        </div>
      </Container>
    </div>
  );
}

import { type Metadata } from "next";
import { getTranslations } from "next-intl/server";

import signupImage from "@/features/auth/assets/signup-pana.svg";
import { AuthCard } from "@/features/auth/components/AuthCard";
import { FacebookAuthButton } from "@/features/auth/components/FacebookAuthButton";
import { GoogleAuthButton } from "@/features/auth/components/GoogleAuthButton";
import { SignupForm } from "@/features/auth/components/SignupForm";
import { StoreLoginContextBanner } from "@/features/auth/components/store-login-context-banner";
import { getStoreLoginContextService } from "@/features/auth/services/get-store-login-context.service";
import { safeAuthRedirectValue } from "@/features/auth/utils/resolve-auth-redirect";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { BlueprintFrame } from "@/features/landing/components/industrial/blueprint-frame";
import { Exhibit } from "@/features/landing/components/industrial/exhibit";
import { MotionScope } from "@/features/landing/components/industrial/motion-scope";
import { Reveal } from "@/features/landing/components/industrial/reveal";
import { SectionShell } from "@/features/landing/components/industrial/section-shell";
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
  const redirectTo = safeAuthRedirectValue(resolvedSearch?.redirect)
  const storeContext = await getStoreLoginContextService(redirectTo)
  const tStore = await getTranslations("auth.storeContext");

  const pageTitle = t("page.header.title");

  return (
    <div className="w-full self-stretch">
      <MotionScope>
      <BlueprintFrame tag={`LANZATE — ${pageTitle.toUpperCase()}`} rev="REV. A">
        <SectionShell id="signup" eyebrow={`01 / ${pageTitle}`} last>
          <Reveal className="max-w-xl">
            <Title size="display">
              {t("panel.title")}
            </Title>
            <Text size="inherit" tone="muted" className="mt-3">{t("panel.subtitle")}</Text>
          </Reveal>

          <div className="mt-10 grid gap-10 md:grid-cols-[1.1fr_1fr] md:items-stretch">
            {/* Left column — the figure, same row and height as the form (hidden on mobile) */}
            <Reveal delay={0.1} className="hidden h-full md:block">
              <Exhibit src={signupImage} alt={t("page.image.alt")} caption="Fig 03 — Sign up" className="h-full" imgClassName="max-h-full w-auto" />
            </Reveal>

            {/* Right column — the form itself */}
            <Reveal delay={0.15} className="h-full">
              <AuthCard
                heading={pageTitle}
                description={t("page.header.description")}
                className="h-full rounded-none border border-border bg-card shadow-none"
                footer={
                  <div className="w-full space-y-4">
                    <div className="flex items-center gap-3">
                      <span aria-hidden="true" className="h-px flex-1 bg-border" />
                      <Text as="span" size="eyebrow">
                        {t("social.label")}
                      </Text>
                      <span aria-hidden="true" className="h-px flex-1 bg-border" />
                    </div>
                    <div className="space-y-3">
                      <GoogleAuthButton locale={locale} redirectTo={redirectTo} className="rounded-sm" />
                      <FacebookAuthButton locale={locale} redirectTo={redirectTo} className="rounded-sm" />
                    </div>

                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-center gap-2">
                        <Text size="xs" as="span">
                          {t("page.links.hasAccount")}
                        </Text>
                        <Link
                          href={redirectTo ? `/login?redirect=${encodeURIComponent(redirectTo)}` : "/login"}
                          className="text-sm font-medium text-primary hover:underline"
                        >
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
                  </div>
                }
              >
                {storeContext && (
                  <StoreLoginContextBanner context={storeContext} label={tStore("signingInFor", { store: storeContext.name })} />
                )}
                <SignupForm defaultEmail={defaultEmail} redirectTo={redirectTo} submitButtonClassName="rounded-sm" />
              </AuthCard>
            </Reveal>
          </div>
        </SectionShell>
      </BlueprintFrame>
      </MotionScope>
    </div>
  );
}

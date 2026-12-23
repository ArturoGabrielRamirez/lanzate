import { type Metadata } from "next";
import { getTranslations } from "next-intl/server";

import loginImage from "@/features/auth/assets/login-pana.svg";
import { AuthCard } from "@/features/auth/components/AuthCard";
import { FacebookAuthButton } from "@/features/auth/components/FacebookAuthButton";
import { GoogleAuthButton } from "@/features/auth/components/GoogleAuthButton";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { LoginPageMessage } from "@/features/auth/components/LoginPageMessage";
import { StoreLoginContextBanner } from "@/features/auth/components/store-login-context-banner";
import { getStoreLoginContextService } from "@/features/auth/services/get-store-login-context.service";
import type { LoginPageProps } from "@/features/auth/types";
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
  const t = await getTranslations("auth.login.page");
  return {
    title: t("title"),
    description: t("description"),
    robots: { index: false, follow: false },
  };
}

export default async function LoginPage({ params, searchParams }: LoginPageProps) {
  const { locale } = await params;
  const { message, error, info, redirect: rawRedirect } = await searchParams;
  // Only a path of this site or a page of the app's own domain / its stores
  // (a buyer coming from a store, sales-bajo-checkout-unused-settings.md)
  const redirect = safeAuthRedirectValue(rawRedirect);
  const storeContext = await getStoreLoginContextService(redirect);
  const t = await getTranslations("auth.login");
  const tNav = await getTranslations("nav");
  const tStore = await getTranslations("auth.storeContext");

  return (
    <div className="w-full self-stretch">
      <MotionScope>
      <BlueprintFrame tag={`LANZATE — ${tNav("access").toUpperCase()}`} rev="REV. A">
        <SectionShell id="access" eyebrow={`01 / ${tNav("access")}`} last>
          <Reveal className="max-w-xl">
            <Title size="display">
              {t("panel.title")}
            </Title>
            <Text size="inherit" tone="muted" className="mt-3">{t("panel.subtitle")}</Text>
          </Reveal>

          <div className="mt-10 grid gap-10 md:grid-cols-[1.1fr_1fr] md:items-stretch">
            {/* Left column — the figure, same row and height as the form (hidden on mobile) */}
            <Reveal delay={0.1} className="hidden h-full md:block">
              <Exhibit src={loginImage} alt={t("page.image.alt")} caption="Fig 02 — Access" className="h-full" imgClassName="max-h-full w-auto" />
            </Reveal>

            {/* Right column — the form itself */}
            <Reveal delay={0.15} className="h-full">
              <AuthCard
                heading={t("page.header.title")}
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
                      <GoogleAuthButton locale={locale} redirectTo={redirect} className="rounded-sm" />
                      <FacebookAuthButton locale={locale} redirectTo={redirect} className="rounded-sm" />
                    </div>

                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-center gap-2">
                        <Text size="xs" as="span">
                          {t("page.links.noAccount")}
                        </Text>
                        <Link
                          href={redirect ? `/signup?redirect=${encodeURIComponent(redirect)}` : "/signup"}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          {t("page.links.signupLink")}
                        </Link>
                      </div>
                      <div className="flex items-center justify-center gap-2">
                        <Link href="/reset-password" className="text-sm font-medium text-primary hover:underline">
                          {t("page.links.resetPassword")}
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
                {(message || error || info) && <LoginPageMessage message={message} error={error} info={info} />}
                <LoginForm redirectTo={redirect} submitButtonClassName="rounded-sm" />
              </AuthCard>
            </Reveal>
          </div>
        </SectionShell>
      </BlueprintFrame>
      </MotionScope>
    </div>
  );
}

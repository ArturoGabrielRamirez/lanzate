import { type Metadata } from "next";
import Image from "next/image";
import { getTranslations } from "next-intl/server";

import loginImage from "@/features/auth/assets/login-pana.svg";
import { AuthCard, FacebookAuthButton, GoogleAuthButton, LoginForm, LoginPageMessage } from "@/features/auth/components";
import type { LoginPageProps } from "@/features/auth/types";
import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Container } from "@/features/global/components/container";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { GlowOrbs } from "@/features/landing/components/glow-orbs";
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
  const { message, error, info, redirect } = await searchParams;
  const t = await getTranslations("auth.login");
  const tNav = await getTranslations("nav");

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
                  src={loginImage}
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
                    {/* <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div> */}
                    <div className="relative flex justify-center text-xs uppercase">
                      <Typography variant="muted">
                        {t("social.label")}
                      </Typography>
                    </div>
                  </div>
                  <GoogleAuthButton locale={locale} redirectTo={redirect} />
                  <FacebookAuthButton locale={locale} redirectTo={redirect} />

                  {/* Links Section */}
                  <div className="pt-4 space-y-2">
                    <div className="flex gap-2 items-center justify-center">
                      <Text size="xs" as="span">
                        {t("page.links.noAccount")}
                      </Text>
                      <Link
                        href="/signup"
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        {t("page.links.signupLink")}
                      </Link>
                    </div>
                    <div className="flex gap-2 items-center justify-center">
                      <Link
                        href="/reset-password"
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        {t("page.links.resetPassword")}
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
              {(message || error || info) && (
                <LoginPageMessage message={message} error={error} info={info} />
              )}
              <LoginForm redirectTo={redirect} />
            </AuthCard>
          </div>
        </div>
      </Container>
    </div>
  );
}

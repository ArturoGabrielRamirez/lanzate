import { ArrowRight } from "lucide-react";
import { type Metadata } from "next";
import Image from "next/image";
import { getTranslations } from "next-intl/server";

import { AUTH_DASHBOARD_ROUTE } from "@/features/auth/constants";
import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Button } from "@/features/global/components/button/button";
import { Container } from "@/features/global/components/container";
import { Title } from "@/features/global/components/typography/title/title";
import { Typography } from "@/features/global/components/typography/typography/typography";
import goodTeamImage from "@/features/landing/assets/good-team.svg";
import { GlowOrbs } from "@/features/landing/components/glow-orbs";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("about.page");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function AboutPage() {
  const t = await getTranslations("about");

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
              {/* Illustration — centered and large */}
              <figure
                aria-hidden="true"
                className="absolute inset-0 flex items-end justify-end"
              >
                <Image
                  src={goodTeamImage}
                  alt=""
                  className="drop-shadow-xl h-4/5 w-auto object-contain"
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

          {/* Right Column — Content */}
          <div className="w-full mx-auto md:mx-0 md:justify-self-start flex items-center">
            <div className="w-full space-y-6">
              <Title size="lg" className="border-none mb-2 pb-0">
                {t("content.heading")}
              </Title>
              <Typography variant="p" className="text-muted-foreground">
                {t("content.paragraph1")}
              </Typography>
              <Typography variant="p" className="text-muted-foreground">
                {t("content.paragraph2")}
              </Typography>
              <Typography variant="p" className="text-muted-foreground">
                {t("content.paragraph3")}
              </Typography>
              <Button size="lg" variant="default" canGlow endIcon={<ArrowRight />} asChild>
                <Link href={AUTH_DASHBOARD_ROUTE}>{t("content.cta")}</Link>
              </Button>
            </div>
          </div>

        </div>
      </Container>
    </div>
  );
}

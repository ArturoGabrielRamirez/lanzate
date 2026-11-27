import { ArrowRight } from "lucide-react";
import { type Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AUTH_DASHBOARD_ROUTE } from "@/features/auth/constants";
import { Button } from "@/features/global/components/button/button";
import { Title } from "@/features/global/components/typography/title/title";
import goodTeamImage from "@/features/landing/assets/good-team.svg";
import { BlueprintFrame } from "@/features/landing/components/industrial/blueprint-frame";
import { Exhibit } from "@/features/landing/components/industrial/exhibit";
import { MotionScope } from "@/features/landing/components/industrial/motion-scope";
import { Reveal } from "@/features/landing/components/industrial/reveal";
import { SectionShell } from "@/features/landing/components/industrial/section-shell";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("team.page");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function TeamPage() {
  const t = await getTranslations("team");
  const tNav = await getTranslations("nav");

  return (
    <div className="w-full self-stretch">
      <MotionScope>
      <BlueprintFrame tag={`LANZATE — ${tNav("moreInfo").toUpperCase()}`} rev="REV. A">
        <SectionShell id="team" eyebrow={`01 / ${tNav("moreInfo")}`} last>
          <Reveal className="max-w-xl">
            <Title size="display">
              {t("panel.title")}
            </Title>
            <p className="mt-3 text-muted-foreground">{t("panel.subtitle")}</p>
          </Reveal>

          <div className="mt-10 grid gap-10 md:grid-cols-[1fr_1.1fr] md:items-stretch">
            {/* Left column — the figure, same row and height as the text (hidden on mobile) */}
            <Reveal delay={0.1} className="hidden h-full md:block">
              <Exhibit src={goodTeamImage} alt="" caption="Fig 01 — Team" className="h-full" imgClassName="max-h-full w-auto" />
            </Reveal>

            {/* Right column — the mission statement */}
            <Reveal delay={0.15} className="flex h-full flex-col justify-center gap-5 border border-border bg-card p-6 md:p-10">
              <h2 className="text-xl font-semibold text-foreground md:text-2xl">{t("content.heading")}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{t("content.paragraph1")}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">{t("content.paragraph2")}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">{t("content.paragraph3")}</p>
              <Button size="lg" variant="default" className="w-fit rounded-sm" endIcon={<ArrowRight />} asChild>
                <Link href={AUTH_DASHBOARD_ROUTE}>{t("content.cta")}</Link>
              </Button>
            </Reveal>
          </div>
        </SectionShell>
      </BlueprintFrame>
      </MotionScope>
    </div>
  );
}

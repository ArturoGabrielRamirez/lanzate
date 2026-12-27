import { ArrowRight, BarChart3, CreditCard, Megaphone, Package, ShoppingCart, Store, Truck, Users } from "lucide-react";
import { type Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AUTH_DASHBOARD_ROUTE } from "@/features/auth/constants";
import { Button } from "@/features/global/components/button/button";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { BlueprintFrame } from "@/features/landing/components/industrial/blueprint-frame";
import { MotionScope } from "@/features/landing/components/industrial/motion-scope";
import { Reveal } from "@/features/landing/components/industrial/reveal";
import { SectionShell } from "@/features/landing/components/industrial/section-shell";
import { Link } from "@/i18n/navigation";

import type { ComponentType } from "react";

const MODULES: Array<{ id: string; icon: ComponentType<{ className?: string }> }> = [
  { id: "inventory", icon: Package },
  { id: "orders", icon: ShoppingCart },
  { id: "payments", icon: CreditCard },
  { id: "analytics", icon: BarChart3 },
  { id: "employees", icon: Users },
  { id: "branches", icon: Store },
  { id: "suppliers", icon: Truck },
  { id: "campaigns", icon: Megaphone },
];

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
    <div className="w-full self-stretch">
      <MotionScope>
        <BlueprintFrame tag={`LANZATE — ${t("eyebrow").toUpperCase()}`} rev="REV. A">
          <SectionShell id="about" eyebrow={`01 / ${t("eyebrow")}`} last>
            <Reveal className="max-w-2xl">
              <Title size="display">
                {t("title")}
              </Title>
              <Text size="inherit" tone="muted" className="mt-3">{t("subtitle")}</Text>
            </Reveal>

            <div className="mt-10 grid gap-px overflow-hidden border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
              {MODULES.map(({ id, icon: Icon }, index) => (
                <Reveal key={id} delay={index * 0.05} className="flex flex-col gap-3 bg-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center border border-border bg-muted">
                      <Icon className="h-5 w-5 text-primary" />
                    </span>
                    <Text as="span" size="caption" mono>0{index + 1}</Text>
                  </div>
                  <h3 className="text-lg font-semibold text-foreground">{t(`modules.${id}.title`)}</h3>
                  <Text size="xs" leading="relaxed">{t(`modules.${id}.description`)}</Text>
                </Reveal>
              ))}
            </div>

            <Reveal delay={0.4} className="mt-10">
              <Button size="lg" variant="default" className="w-fit rounded-sm" endIcon={<ArrowRight />} asChild>
                <Link href={AUTH_DASHBOARD_ROUTE}>{t("cta")}</Link>
              </Button>
            </Reveal>
          </SectionShell>
        </BlueprintFrame>
      </MotionScope>
    </div>
  );
}
